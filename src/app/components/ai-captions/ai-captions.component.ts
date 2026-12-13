import { Component, EventEmitter, Input, Output, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CaptionTone } from '../../models/meme.model';

/**
 * Component providing UI controls for Gemini AI caption generation,
 * including tone selection presets, optional context input, and caption suggestions.
 */
@Component({
  selector: 'app-ai-captions',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <fieldset class="border border-gray-200 dark:border-white/10 p-6 rounded-3xl glass-panel">
      <legend
        class="text-xl font-extrabold px-3 text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-pink-600 dark:from-purple-400 dark:to-pink-400"
      >
        2. AI Captions
      </legend>
      <div class="flex flex-col gap-6 pt-2">
        <div>
          <h3
            class="text-sm font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-3"
          >
            Select a Tone
          </h3>
          <div class="flex flex-wrap gap-2">
            @for (tone of tones(); track tone) {
              <button
                (click)="onToneSelect(tone)"
                type="button"
                [attr.aria-pressed]="selectedTone() === tone"
                class="px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-300 capitalize border border-gray-200 dark:border-white/10"
                [class.bg-purple-600]="selectedTone() === tone"
                [class.text-white]="selectedTone() === tone"
                [class.bg-white/50]="selectedTone() !== tone"
                [class.dark:bg-white/5]="selectedTone() !== tone"
                [class.text-gray-600]="selectedTone() !== tone"
                [class.dark:text-gray-300]="selectedTone() !== tone"
                [class.hover:bg-white/80]="selectedTone() !== tone"
                [class.dark:hover:bg-white/10]="selectedTone() !== tone"
              >
                {{ tone }}
              </button>
            }
          </div>
        </div>
        <!-- Context and Generate Section -->
        <div class="space-y-4">
          <div class="flex flex-col gap-2">
            <div class="flex items-center justify-between">
              <label for="userContext" class="text-sm font-medium text-gray-600 dark:text-white/70"
                >Context (Optional)</label
              >
              @if (userContext) {
                <button
                  (click)="onClearContext()"
                  class="text-xs text-secondary-600 dark:text-secondary-300 hover:text-secondary-700 dark:hover:text-secondary-100 transition-colors"
                  title="Clear context"
                >
                  Clear
                </button>
              }
            </div>
            <textarea
              id="userContext"
              [ngModel]="userContext"
              (ngModelChange)="onContextChange($event)"
              rows="2"
              class="form-glass w-full rounded-lg p-3 text-sm text-white placeholder-white/30 resize-y"
              placeholder="e.g., programming struggle, Monday morning, cats..."
            ></textarea>
          </div>

          <button
            (click)="onGenerate()"
            [disabled]="isLoading || !isApiKeyConfigured"
            class="btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-3 font-semibold shadow-lg transition-all"
            [class.animate-pulse]="isLoading"
          >
            @if (isLoading) {
              <span
                class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
              ></span>
              Thinking...
            } @else {
              <span class="text-lg">✨</span> Magic Captions
            }
          </button>
        </div>
        <div aria-live="polite">
          @if (error) {
            <div
              class="bg-red-500/20 border border-red-500/50 text-red-200 px-4 py-3 rounded-2xl backdrop-blur-md"
              role="alert"
            >
              <strong class="font-bold">Error:</strong>
              <span class="block sm:inline ml-2">{{ error }}</span>
            </div>
          }
        </div>
        @if (captions.length > 0) {
          <div class="space-y-3">
            <h3 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Suggestions:
            </h3>
            @for (caption of captions; track caption) {
              <button
                (click)="applyCaption.emit(caption)"
                type="button"
                class="w-full text-left bg-white/50 dark:bg-white/5 p-3 rounded-xl hover:bg-white/80 dark:hover:bg-white/10 border border-gray-200 dark:border-white/5 transition-all duration-300 text-sm italic text-gray-700 dark:text-gray-200"
              >
                "{{ caption }}"
              </button>
            }
          </div>
        }
      </div>
    </fieldset>
  `,
  styles: [],
})
export class AiCaptionsComponent {
  /** List of available caption tones */
  readonly tones = input.required<CaptionTone[]>();
  /** Currently selected caption tone */
  readonly selectedTone = input.required<CaptionTone | null>();
  /** User-provided context text */
  @Input() userContext: string = '';
  /** Loading state indicator for AI generation process */
  @Input() isLoading: boolean = false;
  /** Flag indicating whether backend API key is configured */
  @Input() isApiKeyConfigured: boolean = true;
  /** Error message to display if AI generation fails */
  @Input() error: string | null = null;
  /** Generated caption strings returned from Gemini API */
  @Input() captions: string[] = [];

  /** Event emitted when a tone button is clicked */
  @Output() selectTone = new EventEmitter<CaptionTone>();
  /** Event emitted when user updates context text input */
  @Output() userContextChange = new EventEmitter<string>();
  /** Event emitted when user clicks Magic Captions generate button */
  @Output() generateCaptions = new EventEmitter<void>();
  /** Event emitted when user selects a suggested caption string */
  @Output() applyCaption = new EventEmitter<string>();

  /**
   * Handles tone button selection.
   * @param tone The selected CaptionTone value.
   */
  onToneSelect(tone: CaptionTone): void {
    this.selectTone.emit(tone);
  }

  /**
   * Handles context textarea value changes.
   * @param value The updated context text string.
   */
  onContextChange(value: string): void {
    this.userContextChange.emit(value);
  }

  /**
   * Clears the context input text.
   */
  onClearContext(): void {
    this.userContextChange.emit('');
  }

  /**
   * Triggers AI caption generation event.
   */
  onGenerate(): void {
    this.generateCaptions.emit();
  }
}
