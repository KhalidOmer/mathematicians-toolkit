import type { AIProvider, AISettings } from './types'

// One small client for every supported AI service. Calls go straight from the
// browser to the provider with the user's own key; nothing passes through us.

export interface ProviderInfo {
  id: Exclude<AIProvider, 'none'>
  name: string
  free: boolean
  defaultModel: string
  keyUrl: string
  steps: string[]
}

export const PROVIDERS: ProviderInfo[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    free: true,
    defaultModel: 'gemini-flash-latest',
    keyUrl: 'https://aistudio.google.com/apikey',
    steps: [
      'Open Google AI Studio (link below) and sign in with any Google account.',
      'Click "Create API key". No card is needed for the free tier.',
      'Copy the key and paste it here.',
    ],
  },
  {
    id: 'claude',
    name: 'Claude (Anthropic)',
    free: false,
    defaultModel: 'claude-haiku-5-5',
    keyUrl: 'https://console.anthropic.com/settings/keys',
    steps: [
      'Open the Claude Console (link below) and sign in.',
      'Add a little credit under Billing (pay per use, separate from a Claude Pro plan).',
      'Create a key under API keys, copy it and paste it here.',
    ],
  },
  {
    id: 'openai',
    name: 'ChatGPT (OpenAI)',
    free: false,
    defaultModel: 'gpt-6.1-terra',
    keyUrl: 'https://platform.openai.com/api-keys',
    steps: [
      'Open the OpenAI platform (link below) and sign in.',
      'Add a little credit under Billing (pay per use, separate from ChatGPT Plus).',
      'Create a secret key, copy it and paste it here.',
    ],
  },
]

export const providerInfo = (id: AIProvider) => PROVIDERS.find((p) => p.id === id)

export const NO_AI: AISettings = { provider: 'none', apiKey: '', model: '' }

export function aiEnabled(ai?: AISettings): ai is AISettings {
  return !!ai && ai.provider !== 'none' && ai.apiKey.trim() !== ''
}

/** Room for a full syllabus, including any thinking the model does before it answers. */
const MAX_OUTPUT = 32_000

const cutOff = () => new Error('The AI answer was too long and got cut off. Try again with a shorter text, for example only the weekly schedule.')

async function fail(res: Response): Promise<never> {
  let msg = `${res.status} ${res.statusText}`
  try {
    const j = await res.json()
    msg = j?.error?.message ?? j?.message ?? msg
  } catch {
    /* keep status text */
  }
  if (res.status === 401 || res.status === 403) msg = `The key was refused (${msg}). Check that it was copied fully.`
  if (res.status === 429) msg = `Limit reached for now (${msg}). Try again later.`
  throw new Error(msg)
}

/** Send one prompt to the user's AI and return the text answer. */
export async function askAI(ai: AISettings, prompt: string, system?: string): Promise<string> {
  const info = providerInfo(ai.provider)
  if (!info || !ai.apiKey.trim()) throw new Error('No AI is set up for this profile.')
  const key = ai.apiKey.trim()
  const model = ai.model.trim() || info.defaultModel

  if (ai.provider === 'gemini') {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
      }),
    })
    if (!res.ok) return fail(res)
    const j = await res.json()
    if (j.candidates?.[0]?.finishReason === 'MAX_TOKENS') throw cutOff()
    return (j.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('')
  }

  if (ai.provider === 'claude') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({ model, max_tokens: MAX_OUTPUT, ...(system ? { system } : {}), messages: [{ role: 'user', content: prompt }] }),
    })
    if (!res.ok) return fail(res)
    const j = await res.json()
    if (j.stop_reason === 'max_tokens') throw cutOff()
    return (j.content ?? []).filter((b: { type: string }) => b.type === 'text').map((b: { text: string }) => b.text).join('')
  }

  // openai
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      messages: [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content: prompt }],
    }),
  })
  if (!res.ok) return fail(res)
  const j = await res.json()
  if (j.choices?.[0]?.finish_reason === 'length') throw cutOff()
  return j.choices?.[0]?.message?.content ?? ''
}

/** Quick check that the key works. */
export async function testAI(ai: AISettings): Promise<string> {
  const out = await askAI(ai, 'Reply with exactly: Connected')
  return out.trim() || 'Connected'
}
