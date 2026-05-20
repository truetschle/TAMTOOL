# TAMtool

A deployable version of your TAMtool prototype with a secure backend API route.

## What changed

The original HTML tried to call the Claude API directly from Safari. This version calls `/api/analyze` instead. The serverless function calls Claude using your private `ANTHROPIC_API_KEY` environment variable.

## Local setup

1. Install Node.js.
2. Install Vercel CLI:

```bash
npm install -g vercel
```

3. From this folder, create a local env file:

```bash
cp .env.example .env.local
```

4. Add your Anthropic API key to `.env.local`.
5. Run locally:

```bash
npm install
vercel dev
```

Open the local URL Vercel gives you.

## Deploy

```bash
vercel --prod
```

In Vercel, add the environment variable:

```text
ANTHROPIC_API_KEY=your_key_here
```

Optional:

```text
ANTHROPIC_MODEL=claude-sonnet-4-20250514
```

## Files

- `index.html` — frontend UI
- `api/analyze.js` — secure backend endpoint
- `vercel.json` — Vercel config
- `.env.example` — environment variable template
