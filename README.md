# AI Flashcards

[![CI](https://github.com/sudubhat23/ai-flashcard-app/actions/workflows/ci.yml/badge.svg)](https://github.com/sudubhat23/ai-flashcard-app/actions/workflows/ci.yml)

A study app that turns any topic or set of notes into flashcards, then helps you learn them with flip, quiz, and typing modes. Decks, progress, and settings are stored per user in the browser.

**Live demo:** https://ai-flashcard-app-green.vercel.app

| Home | Flip study | Quiz |
|---|---|---|
| ![Home dashboard](docs/screenshots/home.png) | ![Flip study mode](docs/screenshots/study.png) | ![Quiz mode](docs/screenshots/quiz.png) |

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
- Vitest for unit tests, GitHub Actions for CI

## Running locally

```bash
npm install
npm run dev
```

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run lint` | Run ESLint |
| `npm test` | Run the unit tests |
| `npm run build` | Production build |

## Testing

The tests cover the logic that matters most and doesn't need a browser:

- **Auth:** registration, the password hash never being stored in plain text, login and wrong-password handling, upgrading legacy accounts, and password changes.
- **AI generation:** AI responses with malformed cards, fallback when the AI is unavailable, and flagging generic placeholder decks.
- **Proxy:** method and input validation, the key being attached server-side only, the current model being used, and rate limiting.

CI runs lint, tests, and the build on every push and pull request.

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

- Cloud sync and server-side accounts, so decks follow the user across devices.
- Spaced repetition using the existing study ratings.
- A light theme and more component tests for the study modes.
