// Client for the server-side AI proxy (api/groq.js). No API keys live in the browser.

export const callAI = async (prompt) => {
  const response = await fetch('/api/groq', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt })
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.error || `AI request failed (${response.status})`)
  }
  return data.content
}

// Models sometimes wrap JSON in code fences even when told not to. Strip them and parse.
export const parseJsonFromAI = (text) => {
  const cleaned = String(text).replace(/```json|```/g, '').trim()
  return JSON.parse(cleaned)
}
