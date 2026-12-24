import type { DevicePreferences } from '../types.js'

export const POCKET_REASONING_OPTIONS = [
  ['off', 'Off · recommended for texting'],
  ['inherit', 'Connection default'],
  ['minimal', 'Minimal'],
  ['low', 'Low'],
  ['medium', 'Medium'],
  ['high', 'High'],
  ['xhigh', 'Extra high'],
  ['max', 'Maximum'],
] as const

export function normalizeReasoningEffort(value: unknown): NonNullable<DevicePreferences['reasoningEffort']> {
  return POCKET_REASONING_OPTIONS.some(([key]) => key === value) ? value as NonNullable<DevicePreferences['reasoningEffort']> : 'off'
}

/** Lumiverse drops the reasoning field for OpenRouter when it is "off", so the model falls back to its own default (DeepSeek: high). */
export function reasoningOff(provider: string, model: string) {
  // shortcut: known model families only; add one when another OpenRouter model overthinks with reasoning off.
  const effort = provider !== 'openrouter' ? '' : /^deepseek\//.test(model) ? 'none' : /^google\/gemini/.test(model) ? 'low' : ''
  return effort ? { source: 'custom' as const, apiReasoning: true, effort } : { source: 'off' as const }
}

export function pocketReasoning(value: unknown) {
  const effort = normalizeReasoningEffort(value)
  return effort === 'off' || effort === 'inherit'
    ? { source: effort }
    : { source: 'custom' as const, apiReasoning: true, effort }
}
