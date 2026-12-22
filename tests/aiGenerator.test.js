import { describe, it, expect, beforeEach, vi } from 'vitest'
import { generateCards, extractCardsFromNotes, generateOfflineFallbackCards } from '../src/utils/aiGenerator.js'

const failFetch = () => vi.fn(async () => { throw new TypeError('Failed to fetch') })

describe('offline fallback', () => {
  it('uses the built-in bank for a known topic', () => {
    const deck = generateOfflineFallbackCards('javascript', 3)
    expect(deck.generic).toBe(false)
    expect(deck.cards).toHaveLength(3)
    deck.cards.forEach(c => expect(c.q && c.a).toBeTruthy())
  })

  it('flags unknown topics as generic placeholders', () => {
    const deck = generateOfflineFallbackCards('quantum chromodynamics', 4)
    expect(deck.generic).toBe(true)
    expect(deck.cards).toHaveLength(4)
    expect(deck.cards[0].q).toContain('Quantum chromodynamics')
  })

  it('never returns more cards than requested', () => {
    expect(generateOfflineFallbackCards('history', 2).cards).toHaveLength(2)
  })
})

describe('generateCards', () => {
  beforeEach(() => {
    globalThis.fetch = failFetch()
  })

  it('falls back to offline cards when the proxy is unreachable', async () => {
    const deck = await generateCards({ topic: 'python', count: 3 })
    expect(deck.source).toBe('offline')
    expect(deck.cards.length).toBeGreaterThan(0)
  })

  it('uses AI cards from a valid proxy response, dropping malformed ones', async () => {
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        content: '```json\n{"title":"Cells","cards":[{"q":"What is a cell?","a":"The basic unit of life."},{"q":"","a":"empty question"},{"a":"no question"}]}\n```'
      })
    }))
    const deck = await generateCards({ topic: 'cells', count: 5 })
    expect(deck.source).toBe('ai')
    expect(deck.title).toBe('Cells')
    expect(deck.cards).toEqual([{ q: 'What is a cell?', a: 'The basic unit of life.' }])
  })

  it('falls back when the AI returns no usable cards', async () => {
    globalThis.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ content: '{"cards":[]}' }) }))
    const deck = await generateCards({ topic: 'javascript', count: 3 })
    expect(deck.source).toBe('offline')
  })
})

describe('extractCardsFromNotes', () => {
  it('builds cards from notes when AI is unavailable', async () => {
    globalThis.fetch = failFetch()
    const deck = await extractCardsFromNotes({
      notes: 'Mitochondria: powerhouse of the cell\nPhotosynthesis - light into sugar',
      count: 5
    })
    expect(deck.source).toBe('offline')
    expect(deck.cards.length).toBeGreaterThanOrEqual(2)
    expect(deck.cards[0].q).toContain('Mitochondria')
  })
})
