import '@angular/compiler';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemeEditorComponent } from './meme-editor.component';
import { CaptionTone, ImageFilter } from '../../models/meme.model';

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value.toString();
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();
vi.stubGlobal('localStorage', localStorageMock);

// Mock GeminiService
const mockGeminiService = {
  checkConfiguration: vi.fn().mockResolvedValue(true),
  generateMemeCaptions: vi.fn().mockResolvedValue(['One', 'Two', 'Three', 'Four', 'Five']),
  generateCaptionsFromText: vi.fn(),
};

// Mock StorageService
const mockStorageService = {
  getItem: vi.fn().mockResolvedValue(null),
  setItem: vi.fn().mockResolvedValue(undefined),
  removeItem: vi.fn().mockResolvedValue(undefined),
  migrateFromLocalStorage: vi.fn().mockResolvedValue(undefined),
};
const mockExportService = {
  copyButtonText: () => 'Copy to Clipboard',
};

// Mock inject
vi.mock('@angular/core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@angular/core')>();
  return {
    ...actual,
    inject: vi.fn().mockImplementation((token) => {
      if (token && typeof token === 'function') {
        if (token.name === 'GeminiService') return mockGeminiService;
        if (token.name === 'StorageService') return mockStorageService;
        if (token.name === 'ExportService') return mockExportService;
      }
      return null;
    }),
  };
});

describe('MemeEditorComponent', () => {
  let component: MemeEditorComponent;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    // Manual instantiation for logic testing
    component = new MemeEditorComponent();
  });

  it('should initialize with default values', () => {
    expect(component.isEditing()).toBe(false);
    expect(component.selectedTone()).toBe(CaptionTone.HUMOROUS);
    expect(component.imageFilter()).toBe(ImageFilter.NONE);
    expect(component.layers()).toHaveLength(0);
  });

  it('should add a text layer', () => {
    component.addTextLayer();
    expect(component.layers()).toHaveLength(1);
    expect(component.layers()[0].text).toBe('New Text Layer');
    expect(component.selectedLayerIndex()).toBe(0);
  });

  it('should delete a text layer', () => {
    component.addTextLayer();
    component.addTextLayer();
    expect(component.layers()).toHaveLength(2);

    component.deleteLayer(0);
    expect(component.layers()).toHaveLength(1);
    expect(component.selectedLayerIndex()).toBe(0);
  });

  it('should update layer properties', () => {
    component.addTextLayer();
    component.updateSelectedLayerProperty('text', 'Updated Text');
    expect(component.layers()[0].text).toBe('Updated Text');
  });

  it('should apply image filters', () => {
    component.applyFilter(ImageFilter.GRAYSCALE);
    expect(component.imageFilter()).toBe(ImageFilter.GRAYSCALE);
    expect(component.computedImageFilter()).toBe('grayscale(100%)');
  });

  it('should select a tone', () => {
    component.selectTone(CaptionTone.SARCASTIC);
    expect(component.selectedTone()).toBe(CaptionTone.SARCASTIC);
  });

  it('does not clear the editor when custom templates are removed', async () => {
    component.selectedImage.set({
      url: 'data:image/png;base64,aW1hZ2U=',
      data: 'aW1hZ2U=',
      mimeType: 'image/png',
    });
    component.customTemplates.set([
      { id: 'template-1', name: 'Saved', url: 'data:image/png;base64,aW1hZ2U=', isCustom: true },
    ]);

    await component.clearAllCustomTemplates();

    expect(component.isEditing()).toBe(true);
    expect(component.selectedImage()?.data).toBe('aW1hZ2U=');
    expect(component.customTemplates()).toHaveLength(0);
  });

  it('does not persist or show Saved without a loaded image', async () => {
    component.selectedImage.set({
      url: 'data:image/png;base64,aW1hZ2U=',
      data: 'aW1hZ2U=',
      mimeType: 'image/png',
    });

    await component.saveState();

    expect(mockStorageService.setItem).not.toHaveBeenCalledWith(
      'savedMemeState',
      expect.anything(),
    );
    expect(component.saveButtonText()).toBe('Save Work');
    expect(component.error()).toContain('valid image');
  });

  it('deletes custom templates by unique id when their image data is the same', async () => {
    const sameUrl = 'data:image/png;base64,aW1hZ2U=';
    const first = { id: 'first', name: 'First', url: sameUrl, isCustom: true };
    const second = { id: 'second', name: 'Second', url: sameUrl, isCustom: true };
    component.customTemplates.set([first, second]);

    await component.deleteCustomTemplate(first);

    expect(component.customTemplates()).toEqual([second]);
    expect(mockStorageService.setItem).toHaveBeenCalledWith('customMemeTemplates', [second]);
  });

  it('preserves custom templates and reports storage errors when deletion fails', async () => {
    const template = {
      id: 'first',
      name: 'First',
      url: 'data:image/png;base64,aW1hZ2U=',
      isCustom: true,
    };
    component.customTemplates.set([template]);
    mockStorageService.setItem.mockRejectedValueOnce(new Error('storage unavailable'));

    await component.deleteCustomTemplate(template);

    expect(component.customTemplates()).toEqual([template]);
    expect(component.error()).toContain('Failed to delete template');
  });

  it('requires confirmation before loading or discarding editor work', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    component.selectedImage.set({
      url: 'data:image/png;base64,aW1hZ2U=',
      data: 'aW1hZ2U=',
      mimeType: 'image/png',
    });
    mockStorageService.getItem.mockClear();

    await component.loadState();
    component.confirmStartOver();

    expect(confirm).toHaveBeenCalledTimes(2);
    expect(mockStorageService.getItem).not.toHaveBeenCalled();
    expect(component.isEditing()).toBe(true);
    confirm.mockRestore();
  });

  it('ignores a stale image load after a newer image has been selected', () => {
    const originalImage = globalThis.Image;
    const images: Array<{
      naturalWidth: number;
      naturalHeight: number;
      onload: (() => void) | null;
      src: string;
    }> = [];
    class ControlledImage {
      naturalWidth = 800;
      naturalHeight = 600;
      onload: (() => void) | null = null;
      src = '';

      constructor() {
        images.push(this);
      }
    }
    vi.stubGlobal('Image', ControlledImage);
    const finalizeImageSelection = Reflect.get(component, '_finalizeImageSelection') as (
      dataUrl: string,
      mimeType: string,
    ) => void;

    finalizeImageSelection.call(component, 'data:image/png;base64,first', 'image/png');
    finalizeImageSelection.call(component, 'data:image/png;base64,second', 'image/png');
    images[0].onload?.();

    expect(component.layers()).toHaveLength(0);
    images[1].onload?.();
    expect(component.layers()).toHaveLength(2);
    vi.stubGlobal('Image', originalImage);
  });

  it('should toggle dark mode', () => {
    const initialMode = component.isDarkMode();
    component.toggleDarkMode();
    expect(component.isDarkMode()).toBe(!initialMode);
    expect(mockStorageService.setItem).toHaveBeenCalledWith('darkMode', !initialMode);
    if (component.isDarkMode()) {
      expect(document.documentElement.classList.contains('dark')).toBe(true);
    } else {
      expect(document.documentElement.classList.contains('dark')).toBe(false);
    }
  });

  it('should load dark mode from storage', async () => {
    mockStorageService.getItem.mockResolvedValueOnce(false);
    // @ts-expect-error accessing private method for test
    await component.initializeStorage();
    expect(component.isDarkMode()).toBe(false);
  });
});
