import '@angular/compiler';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  BrowserDynamicTestingModule,
  platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { AiCaptionsComponent } from '../ai-captions/ai-captions.component';
import { CaptionTone } from '../../models/meme.model';

beforeAll(() => {
  TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
});

describe('AI captions template', () => {
  it('renders tone choices and sends the selected tone to caption generation', () => {
    const generateCaptions = vi.fn();
    const fixture = TestBed.createComponent(AiCaptionsComponent);
    Object.defineProperty(fixture.componentInstance, 'tones', {
      value: signal([CaptionTone.HUMOROUS, CaptionTone.SARCASTIC]),
    });
    Object.defineProperty(fixture.componentInstance, 'selectedTone', {
      value: signal(CaptionTone.HUMOROUS),
    });

    let selectedTone = CaptionTone.HUMOROUS;
    fixture.componentInstance.selectTone.subscribe((tone) => {
      selectedTone = tone;
    });
    fixture.componentInstance.generateCaptions.subscribe(() => {
      generateCaptions('aW1hZ2U=', 'image/png', selectedTone);
    });
    fixture.detectChanges();

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    const toneButton = buttons.find(
      (button) => button.textContent?.trim() === CaptionTone.SARCASTIC,
    );
    const generateButton = buttons.find((button) => button.textContent?.includes('Magic Captions'));
    expect(toneButton).toBeTruthy();
    expect(generateButton).toBeTruthy();

    toneButton?.click();
    generateButton?.click();

    expect(generateCaptions).toHaveBeenCalledWith('aW1hZ2U=', 'image/png', CaptionTone.SARCASTIC);
  });
});
