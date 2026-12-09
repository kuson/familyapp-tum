# Family AI Camp: house rules for Claude

## What this repo is
One family member's first app, built live during a 3-day family AI course.
Nui (the instructor) types the prompts; the app owner tells him what they want.
The owner, audience and idea are in APP_CARD.md. Progress lives in PROGRESS.md.

## Tech rules (keep it simple, keep it working)
- Static web app only: index.html, style.css, app.js, plus an assets/ folder if needed.
  No build step, no backend, no API keys, no login, no npm packages at runtime.
- Use relative paths only, so it works from GitHub Pages (https://<owner>.github.io/<repo>/)
  and when index.html is opened directly from disk.
- Mobile-first and touch-friendly (buttons at least 48px). Must work in iPad Safari,
  Windows Chrome/Edge, Mac Safari/Chrome and on phones.
- Save data with localStorage, wrapped in try/catch. No trackers or analytics.
- Make sound effects with the Web Audio API rather than audio files.
- External libraries only from cdnjs.cloudflare.com or cdn.jsdelivr.net, and only if really needed.
- Language: follow APP_CARD.md (English, Thai, or a language toggle).
- Family-friendly content only. Never put real personal info in the app or repo
  (full names, school, address, phone numbers, photos of people).

## How to work
- One-shot first: the first build must be a complete, playable app, not a skeleton.
- After every meaningful change:
  1. Check it: `node --check app.js`, and if a headless browser (e.g. Playwright) is available,
     load index.html at phone size (390x844) and tablet size (1024x768) and look for console errors.
  2. Update PROGRESS.md (newest entry at the top): version, what works, known bugs,
     and the owner's ideas list (mark done items; never delete the owner's ideas).
  3. Commit with a plain-English message a teenager can read,
     e.g. "Add high score and a sound when you win". Then push.
- Finish every task with: what changed (1-2 lines) and what to test on screen (1-3 bullets).
- Explain things in simple words, no jargon unless asked.

## Auto-save hook
- .claude/hooks/autosave.sh runs after every reply and commits + pushes anything left over
  as "Auto-save". It is a safety net: still make your own clear commits and keep PROGRESS.md
  updated. Don't remove or edit the hook.
