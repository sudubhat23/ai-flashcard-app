# AI Flashcards

A study app that turns any topic or set of notes into flashcards, then helps you learn them with flip, quiz, and typing modes. Decks, progress, and settings are stored per user in the browser.

**Live demo:** https://ai-flashcard-app-green.vercel.app

## Features

- **Generate decks with AI** from a topic (for example, "React Hooks") or by pasting your own notes.
- **Offline fallback.** If the AI is unavailable, the app still works with built-in card banks and a rule-based notes parser. Unknown topics are flagged, so you know those cards are placeholders.
- **Three study modes:** flip cards, multiple-choice quiz, and type-the-answer.
- **AI memory hints** after you mark a card as "Need Review" or "Almost."
- **Manual deck editor** for writing your own cards.
- **Per-user accounts** stored in the browser, with backup export and import.
- **Keyboard shortcuts** in flip mode: Space to flip, 1 / 2 / 3 to rate.

## Tech stack

- React 19 and Vite
- Tailwind CSS 4
- Vercel serverless function for the AI proxy
- Web Crypto API for password hashing (PBKDF2-SHA256)

## Running locally

```bash
npm install
npm run dev
```

`npm run dev` runs only the frontend. To test AI generation locally, run the app with `vercel dev` so the `/api/groq` function is available. Without it, the app uses the offline fallback.

### Environment variables

| Name | Where | Purpose |
|---|---|---|
| `GROQ_API_KEY` | Server only (Vercel project settings, or `.env` for `vercel dev`) | Key for the Groq API. Never put this in a `VITE_` variable, since that would expose it in the browser. |

See `.env.example` for the format.

## How it's built

- **Why a proxy?** The Groq key stays on the server. The browser calls `/api/groq`, which adds the key, validates the request, and applies a simple per-IP rate limit (`api/groq.js`).
- **Why hashed passwords?** Accounts are stored in `localStorage`, so passwords are salted and hashed with PBKDF2 (100k iterations). Accounts created before hashing are upgraded on their next sign-in.

## Known limitations

- Accounts live in one browser. There's no cloud sync, and the local auth is not a substitute for a server-side identity provider.
- The rate limit is best-effort. It resets when the serverless instance recycles.

## Next steps

- Visual polish: loading, empty, and error states, plus mobile layout.
- Spaced repetition using the existing study ratings.
- Tests for the storage, auth, and generator logic, with CI.
