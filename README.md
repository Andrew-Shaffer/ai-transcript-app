## Meeting Transcript Task Extractor

A small Next.js + Tailwind UI that lets you upload a text transcript, sends
it to GPT for analysis, and returns a participant/task matrix so you can see
who agreed to do what after the meeting.

## Prerequisites

- Node.js 18+
- An OpenAI API key with access to the `gpt-4o-mini` (or better) model

## Getting Started

1. Install dependencies

   ```bash
   npm install
   ```

2. Copy the sample environment file and add your OpenAI API key.

   ```bash
   cp env.example .env.local
   # then edit .env.local and set OPENAI_API_KEY
   ```

3. Start the dev server

   ```bash
   npm run dev
   ```

4. Visit [http://localhost:3000](http://localhost:3000), pick a transcript
   (.txt/.md/.rtf/.json/.srt), and click **Analyze transcript**. The UI shows
   a participant-by-task table along with an optional GPT-generated summary.

## How it works

- `src/app/page.tsx` handles the UX: file upload, optimistic states, and
  rendering the table of participants and action items.
- `src/app/api/extract/route.ts` is a server-side route that reads the file,
  trims it to 15k characters, and calls OpenAI with a JSON schema so the
  response is structured (`participants[]`, `tasks[]`, optional evidence).
- `env.example` documents the only required environment variable.

You can deploy the app anywhere that can run a Next.js server (Vercel, etc.).
