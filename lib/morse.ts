import OpenAI from 'openai';

// Server-only settings. Nothing in this file is ever sent to the browser.

export const DEFAULT_BASE_URL = 'https://inference.trymorse.ai/v1';

export function baseUrl(): string {
  return (process.env.MORSE_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
}

export function apiKey(): string {
  return (process.env.MORSE_API_KEY || '').trim();
}

export function hasKey(): boolean {
  return apiKey().length > 0;
}

export function systemPrompt(): string {
  return (process.env.MORSE_SYSTEM_PROMPT || '').trim();
}

export function morse(): OpenAI {
  return new OpenAI({
    apiKey: apiKey(),
    baseURL: baseUrl(),
    maxRetries: 0,
    // Never follow a redirect, so the key can't travel to another address.
    fetchOptions: { redirect: 'error' },
  });
}
