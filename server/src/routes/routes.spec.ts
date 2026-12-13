import { createServer, type Server } from 'node:http';
import express from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import captionsRouter from './captions.js';
import imagesRouter from './images.js';
import {
  GeminiGenerationError,
  generateCaptionsFromImage,
  generateCaptionsFromTemplateName,
} from '../lib/geminiClient.js';

vi.mock('../lib/geminiClient.js', () => ({
  GeminiGenerationError: class GeminiGenerationError extends Error {
    constructor(
      message: string,
      readonly statusCode: 422 | 502,
    ) {
      super(message);
    }
  },
  generateCaptionsFromImage: vi.fn(),
  generateCaptionsFromTemplateName: vi.fn(),
}));

describe('API routes', () => {
  let server: Server;
  let baseUrl: string;

  beforeEach(async () => {
    vi.mocked(generateCaptionsFromImage).mockResolvedValue(['one', 'two', 'three', 'four', 'five']);
    vi.mocked(generateCaptionsFromTemplateName).mockResolvedValue([
      'one',
      'two',
      'three',
      'four',
      'five',
    ]);
    const app = express();
    app.use(express.json({ limit: '11mb' }));
    app.use('/api', captionsRouter);
    app.use('/api', imagesRouter);
    server = createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Test server did not start.');
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    vi.clearAllMocks();
  });

  it('passes the requested tone through image caption generation', async () => {
    const response = await fetch(`${baseUrl}/api/generate-captions-from-image`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        imageBase64: Buffer.from('small image').toString('base64'),
        mimeType: 'image/png',
        tone: 'sarcastic',
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      tone: 'sarcastic',
      captions: ['one', 'two', 'three', 'four', 'five'],
    });
    expect(generateCaptionsFromImage).toHaveBeenCalledWith(
      Buffer.from('small image').toString('base64'),
      'image/png',
      'sarcastic',
      '',
    );
  });

  it('returns quota errors as JSON 429 responses', async () => {
    vi.mocked(generateCaptionsFromTemplateName).mockRejectedValue(
      Object.assign(new Error('RESOURCE_EXHAUSTED'), { status: 429 }),
    );
    const response = await fetch(`${baseUrl}/api/generate-captions-from-text`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ templateName: 'Doge', tone: 'sarcastic' }),
    });

    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({
      success: false,
      message: 'Caption generation quota exceeded. Try again later.',
    });
  });

  it('returns Gemini safety blocks as a clear JSON 422 response', async () => {
    vi.mocked(generateCaptionsFromTemplateName).mockRejectedValue(
      new GeminiGenerationError('Blocked by safety filters.', 422),
    );
    const response = await fetch(`${baseUrl}/api/generate-captions-from-text`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ templateName: 'Doge' }),
    });

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({
      success: false,
      message: 'Blocked by safety filters.',
    });
  });

  it('does not expose upstream error messages on 5xx responses', async () => {
    vi.mocked(generateCaptionsFromTemplateName).mockRejectedValue(
      new Error('private upstream detail'),
    );
    const response = await fetch(`${baseUrl}/api/generate-captions-from-text`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ templateName: 'Doge' }),
    });

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({
      success: false,
      message: 'Caption generation is temporarily unavailable.',
    });
  });

  it.each([
    'http://i.imgur.com/image.png',
    'https://127.0.0.1/image.png',
    'https://i.imgur.com@127.0.0.1/image.png',
    'https://i.imgur.com:444/image.png',
    'https://unapproved.example/image.png',
  ])('rejects unsafe image proxy destinations: %s', async (url) => {
    const response = await fetch(`${baseUrl}/api/template-image?${new URLSearchParams({ url })}`);

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      success: false,
      message: expect.any(String),
    });
  });
});
