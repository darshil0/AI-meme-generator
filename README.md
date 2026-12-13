# AI Meme Generator

![Version 1.11.0](https://img.shields.io/badge/Version-1.11.0-blueviolet?style=flat-square)
![Angular](https://img.shields.io/badge/Angular-21.2-red?style=flat-square&logo=angular)
![Gemini API](https://img.shields.io/badge/Gemini_API-v1.52-blue?style=flat-square)
![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-3.4-38B2AC?style=flat-square&logo=tailwind-css)

AI Meme Generator is a browser-based meme editor. Choose a built-in template or upload an image, generate captions with Gemini, edit text and filters, and export the result.

## Features

- Upload JPG, PNG, GIF, WebP, or BMP images up to 8 MiB.
- Browse 13 built-in templates and save up to 50 custom templates in browser storage.
- Generate up to five image- or template-based captions in 10 editor tones.
- Edit up to 10 text layers, apply image filters, and preview using the same canvas renderer as export.
- Save editor state and custom templates in IndexedDB; download a JPEG or copy a PNG.
- Toggle light and dark themes.

## Documentation

- [Developer guide](docs/DEV_GUIDE.md)
- [Gemini QA and architecture guide](docs/GEMINI.md)
- [Changelog](CHANGELOG.md)

## Requirements

- Node.js `^20.19.0 || ^22.12.0 || >=24`
- npm 9 or newer
- A Gemini API key from [Google AI Studio](https://aistudio.google.com/app/apikey)

## Setup

```bash
git clone https://github.com/darshil0/AI-meme-generator.git
cd AI-meme-generator
npm ci
cd server
npm ci
cp .env.example .env
```

Set `GEMINI_API_KEY` in `server/.env`. The default model is `gemini-2.5-flash`; set `GEMINI_MODEL` to select another supported Gemini model. Configure browser access with a comma-separated `ALLOWED_ORIGINS` list, for example:

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
ALLOWED_ORIGINS=http://localhost:4200
ALLOWED_HOSTS=images.example.com
PORT=4000
```

`ALLOWED_HOSTS` adds external image hosts to the server's built-in template host allowlist. Do not put secrets in frontend environment files.

## Run locally

Start the backend from `server/`:

```bash
npm run dev
```

Then start the Angular app from the repository root in another terminal:

```bash
npm run dev
```

The backend runs at `http://localhost:4000`; the frontend runs at `http://localhost:4200`.

## Checks

```bash
npm run lint
npm test
npm run test:coverage
npm run build

cd server
npm run lint
npm test
npm run build
```

The frontend build is written to `dist/app/browser`.

## API and request limits

- Caption generation is limited to 30 requests per client IP per 15 minutes.
- Template image proxying is limited to 60 requests per client IP per 15 minutes.
- Caption images are limited to 8 MiB; the JSON parser allows 11 MiB to accommodate base64 encoding overhead.
- CORS allows browser origins listed in `ALLOWED_ORIGINS`. Requests without an `Origin` header are not subject to browser CORS checks.
- The image proxy only fetches HTTPS URLs from its built-in host allowlist and any additional `ALLOWED_HOSTS`; it rejects redirects and limits responses to 8 MiB.

## Privacy and data handling

Caption requests send the selected image (or template name), tone, and optional context from the browser to the Express server, which forwards the prompt and image to Google's Gemini API. Google's API data handling therefore applies to those requests. The server does not persist uploaded images. Saved editor state and custom templates are stored in the user's browser using IndexedDB. Built-in template images are fetched through the server-side proxy.

## License

MIT
