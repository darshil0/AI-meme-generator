import { ImageFilter, IMAGE_FILTER_CSS_MAP, TextLayer } from '../models/meme.model';

/** Canvas rendering, CSS filter, and export helpers for meme generation. */
export class CanvasUtils {
  private static readonly FONT_STACK = '"Anton", Impact, "Arial Black", sans-serif';

  static wrapText(text: string, maxWidth: number, measureText: (text: string) => number): string[] {
    return text.split('\n').flatMap((paragraph) => {
      if (!paragraph) return [''];
      const lines: string[] = [];
      let line = '';
      for (const word of paragraph.split(/\s+/)) {
        const candidate = line ? `${line} ${word}` : word;
        if (line && measureText(candidate) > maxWidth) {
          lines.push(line);
          line = word;
        } else {
          line = candidate;
        }
      }
      lines.push(line);
      return lines;
    });
  }

  static getLayerTextShadow(layer: TextLayer): string {
    const color = layer.outlineColor;
    const width = Math.max(1, Math.round(layer.fontSize / 24));
    return [
      `-${width}px -${width}px 0 ${color}`,
      `${width}px -${width}px 0 ${color}`,
      `-${width}px ${width}px 0 ${color}`,
      `${width}px ${width}px 0 ${color}`,
      `0 0 ${width * 2}px rgba(0,0,0,0.5)`,
    ].join(', ');
  }

  static getLayerTextFilter(layer: TextLayer): string {
    return layer.textBlur > 0 ? `blur(${layer.textBlur}px)` : 'none';
  }

  /** Renders the image and text layers to a full-resolution canvas. */
  static async generateMemeCanvas(
    imageSrc: string,
    layers: TextLayer[],
    imageFilter: ImageFilter,
  ): Promise<HTMLCanvasElement | null> {
    if (!imageSrc) return null;

    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx || !img.naturalWidth || !img.naturalHeight) {
          resolve(null);
          return;
        }

        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        ctx.filter = IMAGE_FILTER_CSS_MAP[imageFilter] || IMAGE_FILTER_CSS_MAP[ImageFilter.NONE];
        ctx.drawImage(img, 0, 0);
        ctx.filter = 'none';
        ctx.imageSmoothingEnabled = true;

        if (document.fonts) {
          const fontResults = await Promise.allSettled(
            layers.map((layer) =>
              document.fonts.load(
                `${layer.fontWeight ?? 'normal'} ${layer.fontSize}px ${this.FONT_STACK}`,
                layer.text,
              ),
            ),
          );
          for (const result of fontResults) {
            if (result.status === 'rejected') {
              console.warn(
                'CanvasUtils: Font loading failed; using fallback fonts.',
                result.reason,
              );
            }
          }
        }

        for (const layer of layers) {
          ctx.save();
          ctx.textAlign = layer.textAlign ?? 'center';
          ctx.textBaseline = 'middle';
          ctx.filter = this.getLayerTextFilter(layer);
          ctx.font = `${layer.fontWeight ?? 'normal'} ${layer.fontSize}px ${this.FONT_STACK}`;
          ctx.strokeStyle = layer.outlineColor;
          ctx.lineWidth = Math.max(2, Math.round(layer.fontSize / 20));
          ctx.fillStyle = layer.fontColor;

          const x =
            layer.textAlign === 'left'
              ? 0
              : layer.textAlign === 'right'
                ? canvas.width
                : canvas.width / 2;
          const y = (layer.top / 100) * canvas.height;
          const rotation = ((layer.rotation ?? 0) * Math.PI) / 180;
          ctx.translate(x, y);
          if (rotation) ctx.rotate(rotation);
          const maxWidth = layer.maxWidth && layer.maxWidth > 0 ? layer.maxWidth : canvas.width;
          const lines = this.wrapText(layer.text, maxWidth, (text) => ctx.measureText(text).width);
          const lineHeight = layer.fontSize * 1.2;
          const firstLineY = -((lines.length - 1) * lineHeight) / 2;
          lines.forEach((line, index) => {
            const lineY = firstLineY + index * lineHeight;
            ctx.strokeText(line, 0, lineY, maxWidth);
            ctx.fillText(line, 0, lineY, maxWidth);
          });
          ctx.restore();
        }

        resolve(canvas);
      };
      img.onerror = (error) => {
        console.error('CanvasUtils: Image load failed', error);
        resolve(null);
      };
      img.src = imageSrc;
    });
  }

  static canvasToDataUrl(canvas: HTMLCanvasElement, quality = 0.92): string {
    return canvas.toDataURL('image/jpeg', Math.min(1, Math.max(0, quality)));
  }

  static canvasToBlob(canvas: HTMLCanvasElement, type = 'image/png'): Promise<Blob | null> {
    return new Promise((resolve) => canvas.toBlob(resolve, type));
  }
}
