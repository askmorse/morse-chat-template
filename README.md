# Morse Chat: your own private, uncensored chat app

**A private, uncensored AI chat app you deploy in one click, on your own Morse API key.** Uncensored models first, your key on your server, your chats in your browser.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Faskmorse%2Fmorse-chat-template&env=MORSE_API_KEY&envDescription=Your%20Morse%20API%20key.%20It%20stays%20on%20the%20server%3B%20the%20browser%20never%20sees%20it.&envLink=https%3A%2F%2Ftrymorse.ai%2Finference%3Fsrc%3Dgh-morse-chat-template&project-name=morse-chat&repository-name=morse-chat)

![Morse Chat answering on an uncensored model](docs/screenshot.jpg)

- **Uncensored by default.** The model picker is filled from Morse's live model list on every visit, uncensored models first, and a new chat starts on the first uncensored one. New models show up on their own; nothing is hard-coded.
- **Your key stays on the server.** One server route holds `MORSE_API_KEY` and streams the answer back. The browser only ever talks to your own app.
- **Your chats stay in your browser.** History lives in `localStorage`. The server stores nothing and logs nothing.
- **No analytics, no telemetry.** Not in the app, and Next.js's own build telemetry is switched off. Fonts are bundled at build time, so the browser never calls a font host.
- **Small.** Four runtime dependencies: `next`, `react`, `react-dom` and `openai`.

## Deploy

1. Get an API key at [trymorse.ai/inference](https://trymorse.ai/inference?src=gh-morse-chat-template).
2. Click **Deploy** above and paste the key as `MORSE_API_KEY`.
3. Open your new URL and start chatting.

Anyone who can open your deployment can chat on your key. Set `APP_PASSWORD` to put the app behind a password, or use Vercel's [Deployment Protection](https://vercel.com/docs/deployment-protection). You can give the app its own key in the console and revoke it any time.

## Run it locally

Needs Node 20.9 or later.

```sh
git clone https://github.com/askmorse/morse-chat-template && cd morse-chat-template
cp .env.example .env.local      # paste your key into MORSE_API_KEY
npm install
npm run dev
```

Then open http://localhost:3000.

## Settings

| Variable | What it does |
| --- | --- |
| `MORSE_API_KEY` | Your Morse API key. Required. Read on the server only. |
| `MORSE_DEFAULT_MODEL` | The model a new chat starts on. Default: the first uncensored model the API lists. |
| `MORSE_SYSTEM_PROMPT` | A system prompt added to every chat. |
| `APP_PASSWORD` | Asks for this password (any username) before anyone can use the app. |
| `MORSE_BASE_URL` | Default `https://inference.trymorse.ai/v1`. Any OpenAI-compatible API works. |

## How it works

| File | What it does |
| --- | --- |
| `app/page.tsx` | Reads `GET /v1/models` (public, no key) on every visit and hands the picker only each model's id, name, privacy tiers and context size. |
| `app/api/chat/route.ts` | Checks the request, calls `/v1/chat/completions` with your key, and streams text (and the model's reasoning, when it shares it) back as JSON lines. Never follows a redirect, so the key can't travel anywhere else. |
| `components/Chat.tsx` | The chat, history and model picker. Saves chats to `localStorage` only. |
| `proxy.ts` | The optional `APP_PASSWORD` check. |

It uses the official `openai` SDK with Morse's base URL, because Morse speaks OpenAI's Chat Completions API and the SDK is one package with no runtime dependencies of its own. The Vercel AI SDK would work too, but needs three packages (`ai`, `@ai-sdk/openai-compatible`, `@ai-sdk/react`) and theirs.

## What uncensored models are for

- **Cybersecurity.** Test, monitor, and defend your systems without safety filters blocking real security work.
- **Agent security.** Stress-test your AI agents to identify prompt injection, jailbreak, and tool misuse vulnerabilities.
- **AI & ML research.** Push past the frontier of AI and ML research with models that work with you, not against you.
- **Training data.** Build training sets, eval suites, and classifiers for sensitive data that other models refuse to write.

## Tests

```sh
npm test                                   # offline, against a mocked API
MORSE_API_KEY=sk_morse_... npm run test:live   # one real streamed answer on the default model
npm run build
```

## About Morse

[Morse](https://trymorse.ai/inference?src=gh-morse-chat-template) is private, unrestricted, and open-source inference: an OpenAI-compatible API for open-weight models, uncensored builds included. Providers are bound to keep nothing you send. Docs: [trymorse.ai/inference/docs](https://trymorse.ai/inference/docs?src=gh-morse-chat-template).

## License

MIT, Watermark Labs, Inc.
