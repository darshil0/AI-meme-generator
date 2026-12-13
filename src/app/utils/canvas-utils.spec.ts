import { describe, expect, it, vi } from 'vitest';
import { CanvasUtils } from './canvas-utils';
import { ImageFilter, TextLayer } from '../models/meme.model';

describe('CanvasUtils', () => {
  it('wraps text to the configured width while preserving explicit line breaks', () => {
    const measureText = (text: string) => text.length * 10;

    expect(CanvasUtils.wrapText('one two three\nfour', 50, measureText)).toEqual([
      'one',
      'two',
      'three',
      'four',
    ]);
  });

  it('waits for fonts and draws wrapped lines when generating the export canvas', async () => {
    const calls: string[] = [];
    const context = {
      filter: '',
      imageSmoothingEnabled: false,
      textAlign: 'center' as CanvasTextAlign,
      textBaseline: 'alphabetic' as CanvasTextBaseline,
      font: '',
      strokeStyle: '',
      lineWidth: 1,
      fillStyle: '',
      save: vi.fn(),
      restore: vi.fn(),
      drawImage: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      measureText: vi.fn((text: string) => ({ width: text.length * 10 }) as TextMetrics),
      strokeText: vi.fn(),
      fillText: vi.fn((text: string) => calls.push(text)),
    };
    const canvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => context),
    } as unknown as HTMLCanvasElement;
    const fontSet = {
      load: vi.fn(async () => {
        calls.push('font-loaded');
        return [];
      }),
    };
    const originalFonts = Object.getOwnPropertyDescriptor(document, 'fonts');
    const originalImage = globalThis.Image;
    Object.defineProperty(document, 'fonts', { configurable: true, value: fontSet });

    class ImmediateImage {
      crossOrigin = '';
      naturalWidth = 100;
      naturalHeight = 50;
      onload: (() => void) | null = null;
      onerror: ((error: Event | string) => void) | null = null;

      set src(_value: string) {
        this.onload?.();
      }
    }

    const createElement = vi.spyOn(document, 'createElement').mockReturnValue(canvas);
    vi.stubGlobal('Image', ImmediateImage);
    const layer: TextLayer = {
      id: 1,
      text: 'one two three',
      fontSize: 10,
      fontColor: '#fff',
      outlineColor: '#000',
      textBlur: 0,
      top: 50,
      maxWidth: 50,
    };

    try {
      const rendered = await CanvasUtils.generateMemeCanvas(
        'data:image/png;base64,fixture',
        [layer],
        ImageFilter.NONE,
      );

      expect(rendered).toBe(canvas);
      expect(fontSet.load).toHaveBeenCalledWith(
        'normal 10px "Anton", Impact, "Arial Black", sans-serif',
        layer.text,
      );
      expect(calls).toEqual(['font-loaded', 'one', 'two', 'three']);
      expect(context.strokeText).toHaveBeenCalledTimes(3);
    } finally {
      createElement.mockRestore();
      vi.stubGlobal('Image', originalImage);
      if (originalFonts) Object.defineProperty(document, 'fonts', originalFonts);
      else Reflect.deleteProperty(document, 'fonts');
    }
  });
});
