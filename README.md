# Mathematician's Toolkit

A personal dashboard for mathematicians: teaching, research, daily reading and math news in one place.

## Run it on your computer

You need [Node.js](https://nodejs.org) (version 20 or newer) installed once.

```bash
npm install     # first time only
npm run dev     # then open the address it prints, e.g. http://localhost:5173
```

`npm run dev` also prints a "Network" address you can open on your phone when it's on the same Wi-Fi.

## What's built so far

- **Base:** top bar (date, next event, problem of the day), navigation (side menu on laptop, bottom bar on phone).
- **Profiles:** welcome questions (name, field, research interests, teaching level, daily routine, AI) create a profile. Several people can have their own profile; switch from the avatar menu.
- **Sections** (placeholders for now): My teaching, My research, Today's reading, Math news.

## How it's organised

| Path | What |
| --- | --- |
| `src/types.ts` | Data model (Profile, …) |
| `src/store.ts` | Storage. Saves in the browser for now; the one file to swap for a server later |
| `src/sections.ts` | The four sections and what's planned for each |
| `src/components/` | Screens: Onboarding, TopBar, Shell (layout), Home, placeholders |
| `src/styles.css` | Look and feel (brown + black on cream) |

Stack: React + TypeScript + Vite. No server yet; everything is saved in your browser.

## AI (optional, bring your own)

Each person connects their own AI in the welcome questions or in Edit profile: a free Google Gemini key, or their own Claude or ChatGPT key. The key stays in that browser and is sent only to the chosen service (`src/ai.ts`). "Sign in with a paid ChatGPT/Claude plan" is shown as coming soon; those need the app to be approved by the provider. With no AI, everything still works.
