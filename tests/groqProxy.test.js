import { describe, it, expect, beforeEach, vi } from 'vitest'
import handler from '../api/groq.js'

const makeRes = () => ({
  statusCode: 200,
  headers: {},
  body: undefined,
  setHeader(k, v) { this.headers[k] = v },
  status(code) { this.statusCode = code; return this },
  json(payload) { this.body = payload; return this }
})

const call = async ({ method = 'POST', body, ip = '10.0.0.1' } = {}) => {
  const res = makeRes()
  await handler({ method, body, headers: { 'x-forwarded-for': ip }, socket: {} }, res)
  return res
}

describe('Groq proxy handler', () => {
  beforeEach(() => {
    globalThis.process.env.GROQ_API_KEY = 'test-key-abc'
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({ choices: [{ message: { content: 'hello from model' } }] })
    }))
  })

  it('rejects non-POST methods', async () => {
    const res = await call({ method: 'GET' })
    expect(res.statusCode).toBe(405)
  })

  it('rejects a missing prompt', async () => {
    const res = await call({ body: {} })
    expect(res.statusCode).toBe(400)
  })

  it('rejects prompts over the size limit', async () => {
    const res = await call({ body: { prompt: 'x'.repeat(12001) } })
    expect(res.statusCode).toBe(413)
  })

  it('returns model content and attaches the key server-side only', async () => {
    const res = await call({ body: { prompt: 'hi' } })
    expect(res.statusCode).toBe(200)
    expect(res.body).toEqual({ content: 'hello from model' })
    const [, opts] = globalThis.fetch.mock.calls[0]
    expect(opts.headers.Authorization).toBe('Bearer test-key-abc')
    expect(JSON.stringify(res.body)).not.toContain('test-key-abc')
  })

  it('uses the current model, not the retired one', async () => {
    await call({ body: { prompt: 'hi' } })
    const payload = JSON.parse(globalThis.fetch.mock.calls[0][1].body)
    expect(payload.model).toBe('openai/gpt-oss-120b')
  })

  it('reports missing configuration without calling the provider', async () => {
    delete globalThis.process.env.GROQ_API_KEY
    const res = await call({ body: { prompt: 'hi' }, ip: '10.0.0.2' })
    expect(res.statusCode).toBe(503)
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('rate-limits a client after 20 requests a minute', async () => {
    let last
    for (let i = 0; i < 21; i++) last = await call({ body: { prompt: 'hi' }, ip: '10.9.9.9' })
    expect(last.statusCode).toBe(429)
  })
})
