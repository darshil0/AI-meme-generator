import '@angular/compiler';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/angular';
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
  copyButtonText: { (): string { return 'Copy to Clipboard'; } },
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

  it('renders tone buttons and sends the selected tone to caption generation', async () => {
    const { fixture } = await render(MemeEditorComponent);
    fixture.componentInstance.selectedImage.set({
      url: 'data:image/png;base64,aW1hZ2U=',
      data: 'aW1hZ2U=',
      mimeType: 'image/png',
    });

    const toneButton = screen.getByRole('button', { name: /sarcastic/i });
    expect(toneButton).toBeTruthy();
    await fireEvent.click(toneButton);
    await fireEvent.click(screen.getByRole('button', { name: /magic captions/i }));

    expect(mockGeminiService.generateMemeCaptions).toHaveBeenCalledWith(
      'aW1hZ2U=',
      'image/png',
      CaptionTone.SARCASTIC,
      '',
    );
    expect(screen.getByRole('button', { name: /sarcastic/i }).getAttribute('aria-pressed')).toBe('true');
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
