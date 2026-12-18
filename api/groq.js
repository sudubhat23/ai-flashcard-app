// Vercel serverless function: forwards chat requests to Groq using a server-side key.
// The browser never sees GROQ_API_KEY. Set it in Vercel → Project → Settings → Environment Variables.

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions'
// llama-3.3-70b-versatile was retired by Groq on 2026-08-16. See console.groq.com/docs/deprecations
const MODEL = 'openai/gpt-oss-120b'
const MAX_PROMPT_CHARS = 12000
const MAX_TOKENS = 1024

// Simple per-IP rate limit (best effort; resets when the function instance recycles).
const WINDOW_MS = 60 * 1000
const MAX_REQUESTS_PER_WINDOW = 20
const hits = new Map()

const isRateLimited = (ip) => {
  const now = Date.now()
  const entry = hits.get(ip) || { count: 0, start: now }
  if (now - entry.start > WINDOW_MS) {
    entry.count = 0
    entry.start = now
  }
  entry.count += 1
  hits.set(ip, entry)
  return entry.count > MAX_REQUESTS_PER_WINDOW
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const apiKey = globalThis.process?.env?.GROQ_API_KEY
  if (!apiKey) {
    return res.status(503).json({ error: 'AI service is not configured.' })
  }

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown'
  if (isRateLimited(ip)) {
    return res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' })
  }

  const prompt = req.body?.prompt
  if (typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ error: 'A non-empty "prompt" string is required.' })
  }
  if (prompt.length > MAX_PROMPT_CHARS) {
    return res.status(413).json({ error: 'Prompt is too long.' })
  }

  try {
    const upstream = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        messages: [{ role: 'user', content: prompt }]
      })
    })

    const data = await upstream.json().catch(() => ({}))
    if (!upstream.ok) {
      return res.status(502).json({ error: 'AI provider request failed.' })
    }

    const content = data.choices?.[0]?.message?.content
    if (typeof content !== 'string') {
      return res.status(502).json({ error: 'Unexpected response from AI provider.' })
    }
    return res.status(200).json({ content })
  } catch {
    return res.status(502).json({ error: 'Could not reach AI provider.' })
  }
}
