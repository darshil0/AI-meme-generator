import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  OnInit,
  ViewChild,
  computed,
  effect,
  signal,
  inject,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GeminiService } from '../../services/gemini.service';
import { StorageService } from '../../services/storage.service';
import {
  CaptionTone,
  ImageFilter,
  MemeTemplate,
  TextLayer,
  IMAGE_FILTER_CSS_MAP,
  SavedMemeState,
  MEME_CONSTANTS,
} from '../../models/meme.model';
import { CanvasUtils } from '../../utils/canvas-utils';
import { TemplateGridComponent } from '../template-grid/template-grid.component';
import { AiCaptionsComponent } from '../ai-captions/ai-captions.component';
import { LayerControlsComponent } from '../layer-controls/layer-controls.component';
import { FilterControlsComponent } from '../filter-controls/filter-controls.component';
import { ExportService } from '../../services/export.service';

@Component({
  selector: 'app-meme-editor',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TemplateGridComponent,
    AiCaptionsComponent,
    LayerControlsComponent,
    FilterControlsComponent,
  ],
  templateUrl: './meme-editor.component.html',
  styleUrls: ['./meme-editor.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MemeEditorComponent implements OnInit {
  private readonly injector = inject(Injector);
  private previewCanvasElement?: HTMLCanvasElement;
  private previewRenderId = 0;

  @ViewChild('previewCanvas')
  set previewCanvas(ref: ElementRef<HTMLCanvasElement> | undefined) {
    this.previewCanvasElement = ref?.nativeElement;
    if (this.previewCanvasElement) {
      void this.renderPreview(this.selectedImage()?.url ?? null, this.layers(), this.imageFilter());
    }
  }

  private geminiService = inject(GeminiService);
  private storageService = inject(StorageService);
  exportService = inject(ExportService);

  selectedImage = signal<{ url: string; data: string; mimeType: string } | null>(null);
  captions = signal<string[]>([]);
  isLoading = signal(false);
  loadingTemplateUrl = signal<string | null>(null);
  error = signal<string | null>(null);
  isApiKeyConfigured = signal(false);
  uploadProgress = signal<number | null>(null);
  selectedTemplateName = signal<string | null>(null);
  loadingPreviewUrl = signal<string | null>(null);
  saveButtonText = signal('Save Work');
  savedStateExists = signal(false);
  downloadQuality = signal<number>(0.92);
  isDarkMode = signal(true);
  downloadQualities = [
    { label: 'High (Original)', value: 0.95 },
    { label: 'High', value: 0.92 },
    { label: 'Medium', value: 0.75 },
    { label: 'Low', value: 0.5 },
  ] as const;
  layers = signal<TextLayer[]>([]);
  selectedLayerIndex = signal<number | null>(null);
  private nextLayerId = signal(1);
  imageFilter = signal<ImageFilter>(ImageFilter.NONE);
  filters: ImageFilter[] = [
    ImageFilter.NONE,
    ImageFilter.GRAYSCALE,
    ImageFilter.SEPIA,
    ImageFilter.INVERT,
    ImageFilter.BLUR,
    ImageFilter.BRIGHTNESS,
    ImageFilter.CONTRAST,
  ];
  selectedTone = signal<CaptionTone>(CaptionTone.HUMOROUS);
  tones: CaptionTone[] = [
    CaptionTone.HUMOROUS,
    CaptionTone.SARCASTIC,
    CaptionTone.WHOLESOME,
    CaptionTone.ABSURD,
    CaptionTone.DARK,
    CaptionTone.PROFESSIONAL,
    CaptionTone.POETIC,
  ];
  userContext = signal('');
  customTemplates = signal<MemeTemplate[]>([]);
  showSaveTemplateInput = signal(false);
  newTemplateName = signal('');
  templateSearchQuery = signal('');
  private templateCache = new Map<string, { data: string; mimeType: string }>();
  private imageDimensions = signal<{ width: number; height: number } | null>(null);
  private readonly maxCustomTemplates = MEME_CONSTANTS.MAX_CUSTOM_TEMPLATES;

  hasImage = computed(() => !!this.selectedImage());
  isEditing = computed(() => this.hasImage() || this.loadingPreviewUrl() !== null);
  filteredTemplates = computed(() => {
    const all = [...this.defaultTemplates, ...this.customTemplates()];
    const query = this.templateSearchQuery().toLowerCase().trim();
    return query ? all.filter((template) => template.name.toLowerCase().includes(query)) : all;
  });
  selectedLayer = computed(() => {
    const index = this.selectedLayerIndex();
    const currentLayers = this.layers();
    return index !== null && index >= 0 && index < currentLayers.length
      ? currentLayers[index]
      : null;
  });
  computedImageFilter = computed(
    () => IMAGE_FILTER_CSS_MAP[this.imageFilter()] || IMAGE_FILTER_CSS_MAP[ImageFilter.NONE],
  );

  defaultTemplates: MemeTemplate[] = [
    { name: 'Surprised Pikachu', url: '/api/template-image?url=https://i.imgur.com/2N2gM4i.jpg' },
    { name: 'Doge', url: '/api/template-image?url=https://i.imgur.com/Vb69B6Y.jpg' },
    {
      name: 'Distracted Boyfriend',
      url: '/api/template-image?url=https://i.imgur.com/vH12S57.jpg',
    },
    {
      name: 'Woman Yelling at Cat',
      url: '/api/template-image?url=https://i.imgur.com/hPqvA8x.jpg',
    },
    { name: 'Is This a Pigeon?', url: '/api/template-image?url=https://i.imgur.com/sSwhLMB.jpg' },
    { name: 'Two Buttons', url: '/api/template-image?url=https://i.imgur.com/3sU6n2p.jpg' },
    { name: '"This is Fine" Dog', url: '/api/template-image?url=https://i.imgur.com/c4jt321.png' },
    { name: 'Drake Hotline Bling', url: '/api/template-image?url=https://i.imgur.com/GfO5UsK.jpg' },
    {
      name: 'Hide the Pain Harold',
      url: '/api/template-image?url=https://i.imgur.com/p5A2Yv0.jpg',
    },
    { name: '"Change My Mind"', url: '/api/template-image?url=https://i.imgur.com/s15dBTA.jpg' },
    { name: 'Expanding Brain', url: '/api/template-image?url=https://i.imgur.com/2JsV43k.jpg' },
    { name: 'Mocking SpongeBob', url: '/api/template-image?url=https://i.imgur.com/8z8vX9p.jpg' },
    { name: 'Success Kid', url: '/api/template-image?url=https://i.imgur.com/7kJ2z4m.jpg' },
  ];

  constructor() {
    this.isApiKeyConfigured.set(true);
    this.geminiService
      .checkConfiguration()
      .then((configured) => this.isApiKeyConfigured.set(configured));
    void this.initializeStorage();
  }

  ngOnInit(): void {
    effect(
      () => {
        const image = this.selectedImage();
        const layers = this.layers();
        const filter = this.imageFilter();
        void this.renderPreview(image?.url ?? null, layers, filter);
      },
      { injector: this.injector },
    );
  }

  toggleDarkMode(): void {
    this.isDarkMode.update((value) => !value);
    this.updateDarkMode();
  }

  private updateDarkMode(): void {
    document.documentElement.classList.toggle('dark', this.isDarkMode());
    void this.storageService.setItem('darkMode', this.isDarkMode());
  }

  private async initializeStorage(): Promise<void> {
    await this.storageService.migrateFromLocalStorage([
      'customMemeTemplates',
      'savedMemeState',
      'darkMode',
    ]);
    const darkMode = await this.storageService.getItem<boolean>('darkMode');
    if (darkMode !== null) this.isDarkMode.set(darkMode);
    this.updateDarkMode();
    await this.loadCustomTemplates();
    await this.checkForSavedState();
  }

  private async loadCustomTemplates(): Promise<void> {
    const templates = await this.storageService.getItem<MemeTemplate[]>('customMemeTemplates');
    if (templates) {
      this.customTemplates.set(
        templates
          .filter((template) => template.isCustom)
          .map((template) => ({ ...template, id: template.id ?? globalThis.crypto.randomUUID() })),
      );
    }
  }

  private async checkForSavedState(): Promise<void> {
    this.savedStateExists.set(
      !!(await this.storageService.getItem<SavedMemeState>('savedMemeState')),
    );
  }

  getLayerTextShadow(layer: TextLayer): string {
    return CanvasUtils.getLayerTextShadow(layer);
  }
  getLayerTextFilter(layer: TextLayer): string {
    return CanvasUtils.getLayerTextFilter(layer);
  }

  private getImageDimensions(): { width: number; height: number } | null {
    return this.imageDimensions();
  }

  private async renderPreview(
    imageUrl: string | null,
    layers: TextLayer[],
    imageFilter: ImageFilter,
  ): Promise<void> {
    const renderId = ++this.previewRenderId;
    const preview = this.previewCanvasElement;
    if (!imageUrl || !preview) return;

    const rendered = await CanvasUtils.generateMemeCanvas(imageUrl, layers, imageFilter);
    if (
      renderId !== this.previewRenderId ||
      preview !== this.previewCanvasElement ||
      this.selectedImage()?.url !== imageUrl
    ) {
      return;
    }
    if (!rendered) {
      this.error.set('Failed to render meme preview.');
      return;
    }

    preview.width = rendered.width;
    preview.height = rendered.height;
    const context = preview.getContext('2d');
    if (!context) {
      this.error.set('Failed to render meme preview.');
      return;
    }
    context.clearRect(0, 0, preview.width, preview.height);
    context.drawImage(rendered, 0, 0);
  }

  initializeLayers(imageWidth: number): void {
    this.nextLayerId.set(1);
    const fontSize = Math.max(Math.round(imageWidth / 18), 36);
    const createLayer = (text: string, top: number): TextLayer => ({
      id: this.nextLayerId(),
      text,
      fontSize,
      fontColor: '#FFFFFF',
      outlineColor: '#000000',
      textBlur: 0.5,
      top,
    });
    const topLayer = createLayer('TOP TEXT', 8);
    this.nextLayerId.update((id) => id + 1);
    const bottomLayer = createLayer('BOTTOM TEXT', 92);
    this.nextLayerId.update((id) => id + 1);
    this.layers.set([topLayer, bottomLayer]);
    this.selectedLayerIndex.set(0);
  }

  private _resetEditorState(keepTemplateName = false): void {
    this.error.set(null);
    this.selectedImage.set(null);
    this.captions.set([]);
    this.uploadProgress.set(null);
    if (!keepTemplateName) this.selectedTemplateName.set(null);
    this.imageFilter.set(ImageFilter.NONE);
    this.showSaveTemplateInput.set(false);
    this.loadingPreviewUrl.set(null);
    this.loadingTemplateUrl.set(null);
    this.layers.set([]);
    this.selectedLayerIndex.set(null);
    this.imageDimensions.set(null);
  }

  /** Public template action; keeps private state-reset implementation out of template access. */
  resetEditorState(): void {
    this._resetEditorState();
  }

  confirmStartOver(): void {
    if (window.confirm('Start over and discard the current meme?')) this._resetEditorState();
  }

  private _finalizeImageSelection(dataUrl: string, mimeType: string): void {
    const base64Data = dataUrl.split(',', 2)[1] ?? '';
    this.selectedImage.set({ url: dataUrl, data: base64Data, mimeType });
    this.uploadProgress.set(null);
    this.loadingTemplateUrl.set(null);
    this.loadingPreviewUrl.set(null);
    const img = new Image();
    img.onload = () => {
      if (this.selectedImage()?.url !== dataUrl || !img.naturalWidth || !img.naturalHeight) return;
      this.imageDimensions.set({ width: img.naturalWidth, height: img.naturalHeight });
      this.initializeLayers(img.naturalWidth);
    };
    img.src = dataUrl;
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!input || !file) return;
    if (
      !MEME_CONSTANTS.SUPPORTED_MIME_TYPES.includes(
        file.type as (typeof MEME_CONSTANTS.SUPPORTED_MIME_TYPES)[number],
      )
    ) {
      this.error.set('Unsupported image type. Please use JPG, PNG, GIF, WebP, or BMP.');
      return;
    }
    if (file.size > MEME_CONSTANTS.MAX_FILE_SIZE) {
      this.error.set(
        `File size must be less than ${MEME_CONSTANTS.MAX_FILE_SIZE / 1024 / 1024}MB.`,
      );
      return;
    }
    this._resetEditorState();
    this.uploadProgress.set(0);
    input.value = '';
    const reader = new FileReader();
    reader.onprogress = (progress) => {
      if (progress.lengthComputable && progress.total > 0)
        this.uploadProgress.set(Math.round((progress.loaded / progress.total) * 100));
    };
    reader.onload = () => {
      if (typeof reader.result === 'string') this._finalizeImageSelection(reader.result, file.type);
      else this.error.set('Failed to read file. Please try another image.');
    };
    reader.onerror = () => {
      this.error.set('Failed to read file. Please try another image.');
      this.uploadProgress.set(null);
    };
    reader.readAsDataURL(file);
  }

  async selectTemplate(template: MemeTemplate): Promise<void> {
    if (this.loadingTemplateUrl()) return;
    this._resetEditorState(true);
    this.selectedTemplateName.set(template.name);
    if (template.isCustom) {
      const match = template.url.match(/^data:(.+?);base64,/);
      if (match) {
        this._finalizeImageSelection(template.url, match[1]);
        return;
      }
    }
    const cached = this.templateCache.get(template.url);
    if (cached) {
      this._finalizeImageSelection(
        `data:${cached.mimeType};base64,${cached.data}`,
        cached.mimeType,
      );
      return;
    }
    this.loadingTemplateUrl.set(template.url);
    this.loadingPreviewUrl.set(template.url);
    try {
      const imageData = await this.loadImageData(template.url);
      if (imageData) {
        this.templateCache.set(template.url, imageData);
        this._finalizeImageSelection(
          `data:${imageData.mimeType};base64,${imageData.data}`,
          imageData.mimeType,
        );
      }
    } catch (error) {
      console.warn('Template load failed:', error);
      this.error.set(
        'Could not load template image (possibly blocked by CORS). You can still generate captions.',
      );
      this.selectedImage.set({ url: template.url, data: '', mimeType: 'image/png' });
    } finally {
      this.loadingTemplateUrl.set(null);
      this.loadingPreviewUrl.set(null);
    }
  }

  private loadImageData(url: string): Promise<{ data: string; mimeType: string }> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        ctx.drawImage(img, 0, 0);
        try {
          const match = canvas.toDataURL('image/png').match(/^data:(.+?);base64,(.*)$/);
          if (match) resolve({ data: match[2], mimeType: match[1] });
          else reject(new Error('Invalid data URL format'));
        } catch {
          reject(new Error('Failed to convert image to data URL'));
        }
      };
      img.onerror = () => reject(new Error('Image load failed'));
      img.src = url;
    });
  }

  selectLayer(index: number): void {
    this.selectedLayerIndex.set(this.selectedLayerIndex() === index ? null : index);
  }

  addTextLayer(): void {
    const currentLayers = this.layers();
    if (currentLayers.length >= MEME_CONSTANTS.MAX_LAYERS) {
      this.error.set(`You can only have up to ${MEME_CONSTANTS.MAX_LAYERS} text layers.`);
      return;
    }
    const dims = this.getImageDimensions();
    const layer: TextLayer = {
      id: this.nextLayerId(),
      text: 'New Text Layer',
      fontSize: dims ? Math.max(Math.round(dims.width / 20), 36) : 48,
      fontColor: '#FFFFFF',
      outlineColor: '#000000',
      textBlur: 0,
      top: 50,
    };
    this.layers.update((layers) => [...layers, layer]);
    this.nextLayerId.update((id) => id + 1);
    this.selectedLayerIndex.set(this.layers().length - 1);
  }

  deleteLayer(index: number, event?: Event): void {
    event?.stopPropagation();
    const selected = this.selectedLayerIndex();
    this.layers.update((layers) => layers.filter((_, i) => i !== index));
    if (selected === index) this.selectedLayerIndex.set(null);
    else if (selected !== null && selected > index) this.selectedLayerIndex.set(selected - 1);
  }

  moveLayer(index: number, direction: 'up' | 'down', event?: Event): void {
    event?.stopPropagation();
    const layers = this.layers();
    const target = direction === 'up' ? index - 1 : index + 1;
    if (index < 0 || index >= layers.length || target < 0 || target >= layers.length) return;
    const next = [...layers];
    [next[index], next[target]] = [next[target], next[index]];
    this.layers.set(next);
    this.selectedLayerIndex.set(target);
  }

  updateSelectedLayerProperty<K extends keyof TextLayer>(property: K, value: TextLayer[K]): void {
    const index = this.selectedLayerIndex();
    if (index === null || index < 0 || index >= this.layers().length) return;
    this.layers.update((layers) =>
      layers.map((layer, i) => (i === index ? { ...layer, [property]: value } : layer)),
    );
  }

  handleLayerUpdate(event: { property: string; value: string | number | null }): void {
    this.updateSelectedLayerProperty(event.property as keyof TextLayer, event.value as never);
  }

  async generateCaptions(): Promise<void> {
    if (!this.hasImage() && !this.selectedTemplateName()) {
      this.error.set('Please select an image or template first.');
      return;
    }
    if (this.isLoading()) return;
    this.isLoading.set(true);
    this.error.set(null);
    this.captions.set([]);
    try {
      const image = this.selectedImage();
      const captions = image?.data
        ? await this.geminiService.generateMemeCaptions(
            image.data,
            image.mimeType,
            this.selectedTone(),
            this.userContext(),
          )
        : await this.geminiService.generateCaptionsFromText(
            this.selectedTemplateName()!,
            this.selectedTone(),
            this.userContext(),
          );
      this.captions.set(captions.slice(0, 10));
    } catch (error) {
      this.error.set(
        error instanceof HttpErrorResponse
          ? (error.error?.message ?? 'Failed to generate captions.')
          : error instanceof Error
            ? error.message
            : 'Failed to generate captions.',
      );
    } finally {
      this.isLoading.set(false);
    }
  }

  applyCaption(caption: string): void {
    const parts = caption.split(/[-|/]\s+|\s+\/\s+|\s+-\s+/i);
    this.layers.update((layers) => {
      if (!layers.length) return layers;
      const updated = [...layers];
      updated[0] = { ...updated[0], text: parts[0]?.trim() || '' };
      if (updated.length > 1 && parts[1])
        updated[1] = { ...updated[1], text: parts.slice(1).join(' ').trim() };
      return updated;
    });
  }

  async downloadMeme(): Promise<void> {
    const imageUrl = this.selectedImage()?.url;
    if (!imageUrl) {
      this.error.set('Cannot generate meme. Please ensure an image is loaded.');
      return;
    }
    const canvas = await CanvasUtils.generateMemeCanvas(
      imageUrl,
      this.layers(),
      this.imageFilter(),
    );
    if (!canvas) {
      this.error.set('Failed to generate meme canvas.');
      return;
    }
    await this.exportService.downloadMeme(canvas, this.downloadQuality());
  }

  async copyMemeToClipboard(): Promise<void> {
    const imageUrl = this.selectedImage()?.url;
    if (!imageUrl) {
      this.error.set('Cannot copy meme. Please ensure an image is loaded.');
      return;
    }
    const canvas = await CanvasUtils.generateMemeCanvas(
      imageUrl,
      this.layers(),
      this.imageFilter(),
    );
    if (!canvas) {
      this.error.set('Failed to generate meme canvas.');
      return;
    }
    if (!(await this.exportService.copyToClipboard(canvas)))
      this.error.set('Failed to copy. Try downloading instead.');
  }

  async saveState(): Promise<void> {
    if (!this.isEditing()) return;
    const image = this.selectedImage();
    const dimensions = this.imageDimensions();
    if (!image?.data || !dimensions?.width || !dimensions.height) {
      this.error.set('Load a valid image before saving your work.');
      return;
    }
    const state: SavedMemeState = {
      version: 1,
      selectedImage: { ...image, dimensions },
      layers: this.layers(),
      imageFilter: this.imageFilter(),
      selectedTemplateName: this.selectedTemplateName(),
      userContext: this.userContext(),
      selectedTone: this.selectedTone(),
      downloadQuality: this.downloadQuality(),
      nextLayerId: this.nextLayerId(),
      timestamp: new Date().toISOString(),
    };
    try {
      await this.storageService.setItem('savedMemeState', state);
      this.savedStateExists.set(true);
      this.saveButtonText.set('💾 Saved!');
      setTimeout(() => this.saveButtonText.set('Save Work'), 2000);
    } catch {
      this.error.set('Failed to save state. Storage might be full.');
    }
  }

  async loadState(): Promise<void> {
    if (!window.confirm('Load the saved meme and discard the current work?')) return;
    try {
      const state = await this.storageService.getItem<SavedMemeState>('savedMemeState');
      if (!state) throw new Error('No saved state found');
      this._resetEditorState(state.selectedTemplateName !== null);
      this.selectedImage.set(
        state.selectedImage
          ? {
              url: state.selectedImage.url,
              data: state.selectedImage.data,
              mimeType: state.selectedImage.mimeType,
            }
          : null,
      );
      this.imageDimensions.set(state.selectedImage?.dimensions ?? null);
      const restoredLayers = state.layers ?? [];
      this.layers.set(restoredLayers);
      // Make the first restored layer active so the layer controls work immediately.
      this.selectedLayerIndex.set(restoredLayers.length > 0 ? 0 : null);
      this.imageFilter.set(state.imageFilter || ImageFilter.NONE);
      this.selectedTemplateName.set(state.selectedTemplateName);
      this.userContext.set(state.userContext || '');
      this.selectedTone.set(state.selectedTone || CaptionTone.HUMOROUS);
      this.downloadQuality.set(state.downloadQuality ?? MEME_CONSTANTS.DEFAULT_QUALITY);
      this.nextLayerId.set(state.nextLayerId || 1);
      this.error.set(null);
    } catch {
      this.error.set('Failed to load state. Starting fresh.');
      await this.storageService.removeItem('savedMemeState');
      this.savedStateExists.set(false);
    }
  }

  async saveCustomTemplate(): Promise<void> {
    const name = this.newTemplateName().trim();
    const image = this.selectedImage();
    if (!name || !image?.data) {
      this.error.set('Need both image and template name.');
      return;
    }
    if (this.customTemplates().length >= this.maxCustomTemplates) {
      this.error.set(
        `You can only save up to ${this.maxCustomTemplates} custom templates. Delete some before adding more.`,
      );
      return;
    }
    // Duplicate detection must not depend on the current search filter.
    const allTemplates = [...this.defaultTemplates, ...this.customTemplates()];
    if (
      allTemplates.some(
        (template) => template.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase(),
      )
    ) {
      this.error.set('Template name already exists.');
      return;
    }
    const template: MemeTemplate = {
      id: globalThis.crypto.randomUUID(),
      name,
      url: `data:${image.mimeType};base64,${image.data}`,
      isCustom: true,
    };
    const updated = [...this.customTemplates(), template];
    try {
      await this.storageService.setItem('customMemeTemplates', updated);
      this.customTemplates.set(updated);
      this.newTemplateName.set('');
      this.showSaveTemplateInput.set(false);
      this.error.set(null);
    } catch {
      this.error.set('Failed to save template. Storage might be full.');
    }
  }

  async deleteCustomTemplate(template: MemeTemplate, event?: Event): Promise<void> {
    event?.stopPropagation();
    if (!template.id) {
      this.error.set('Unable to delete this template. Reload the template list and try again.');
      return;
    }
    const updated = this.customTemplates().filter((item) => item.id !== template.id);
    try {
      await this.storageService.setItem('customMemeTemplates', updated);
      this.customTemplates.set(updated);
      this.error.set(null);
    } catch {
      this.error.set('Failed to delete template. Storage might be unavailable.');
    }
  }

  async clearSavedMemeState(): Promise<void> {
    await this.storageService.removeItem('savedMemeState');
    this.savedStateExists.set(false);
    this._resetEditorState();
  }

  async clearAllCustomTemplates(): Promise<void> {
    try {
      await this.storageService.removeItem('customMemeTemplates');
      this.customTemplates.set([]);
      this.error.set(null);
    } catch {
      this.error.set('Failed to clear custom templates. Storage might be unavailable.');
    }
  }

  applyFilter(filter: ImageFilter): void {
    this.imageFilter.set(filter);
  }
  selectTone(tone: CaptionTone): void {
    this.selectedTone.set(tone);
  }
}
