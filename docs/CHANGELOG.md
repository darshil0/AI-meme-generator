# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

No unreleased changes.

## [1.11.0] - 2026-12-13

### Added

- Configurable Gemini model selection with `GEMINI_MODEL`, defaulting to `gemini-2.5-flash`.
- Required caption-tone inputs and a template-level test that verifies tone selection and API propagation.
- Server `.env` loading for development and production start scripts.
- Express rate limiting for Gemini generation and template image proxy routes.
- Configurable CORS origin allowlisting through `ALLOWED_ORIGINS`.
- Canvas unit tests and frontend test coverage support through `@vitest/coverage-v8`.
- GitHub Actions CI for frontend and server install, lint, test, and build steps.
- Engine requirements, strict TypeScript configuration, and a Tailwind class-based dark mode.

### Changed

- Raised the base64 image request parser allowance and aligned it with the 8 MiB frontend/server image limit.
- Unified canvas preview and export rendering, including font loading, fallback fonts, and text wrapping.
- Updated caption generation to accept a 200 response with tone and five usable captions.
- Replaced stale script and dependency setup documentation with `npm ci` and Node 20/22/24 requirements.
- Removed the manual stylesheet link, esm.sh import map, redundant Angular compiler import, HTML sanitizer, and duplicate font imports.

### Fixed

- Fixed server `ReadableStream` typing and excluded `*.spec.ts` files from the server build.
- Protected custom template and editor state operations against stale URLs, missing images, invalid IDs, and storage failures.
- Added confirmation before loading saved state or starting over.
- Guarded stale image loads during image selection.
- Made empty maximum-width values emit `null` rather than `0`.
- Corrected dark-mode shell and toggle styling.
- Updated JSON error handling, Gemini quota responses, safety-block responses, and upstream 5xx privacy.
- Added SSRF protections and route tests for the template image proxy.

### Documentation

- Updated the README with setup, environment variables, limits, privacy, testing, and Node requirements.
- Updated the developer and Gemini QA guides to match the current implementation.
- Added CI and release tooling documentation.

[Unreleased]: https://github.com/darshil0/AI-meme-generator/compare/v1.11.0...HEAD
[1.11.0]: https://github.com/darshil0/AI-meme-generator/releases/tag/v1.11.0
