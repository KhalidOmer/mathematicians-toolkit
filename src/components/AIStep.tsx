import { useState } from 'react'
import type { AIProvider, AISettings } from '../types'
import { PROVIDERS, providerInfo, testAI } from '../ai'

type Mode = 'plan' | 'free' | 'key' | 'none'

const modeOf = (ai: AISettings): Mode => (ai.provider === 'none' ? 'none' : ai.provider === 'gemini' ? 'free' : 'key')

export default function AIStep({ ai, onChange }: { ai: AISettings; onChange: (ai: AISettings) => void }) {
  const [mode, setMode] = useState<Mode>(modeOf(ai))
  const [status, setStatus] = useState<{ kind: 'ok' | 'err' | 'busy'; text: string } | null>(null)
  const [showKey, setShowKey] = useState(false)
  const info = providerInfo(ai.provider)

  const pick = (m: Mode) => {
    setMode(m)
    setStatus(null)
    if (m === 'none' || m === 'plan') onChange({ ...ai, provider: 'none' })
    if (m === 'free') onChange({ provider: 'gemini', apiKey: ai.provider === 'gemini' ? ai.apiKey : '', model: '' })
    if (m === 'key' && (ai.provider === 'none' || ai.provider === 'gemini')) onChange({ provider: 'claude', apiKey: '', model: '' })
  }

  const test = async () => {
    setStatus({ kind: 'busy', text: 'Testing…' })
    try {
      await testAI(ai)
      setStatus({ kind: 'ok', text: 'Connected. AI features are ready.' })
    } catch (e) {
      setStatus({ kind: 'err', text: (e as Error).message })
    }
  }

  const options: [Mode, string, string][] = [
    ['plan', 'Use my paid ChatGPT or Claude plan', 'No key and no extra fee.'],
    ['free', 'Free Google Gemini key', 'Free, with a daily limit. Best if you have no paid plan.'],
    ['key', 'My own Claude or ChatGPT key', 'Pay per use, a few cents per task.'],
    ['none', 'Skip for now', 'Everything still works; you type things in yourself.'],
  ]

  return (
    <fieldset>
      <legend>Your AI</legend>
      <p className="hint">
        Some features work better with AI, like reading a syllabus and building your lessons. Connect the AI you already use. You can change this
        any time in your profile.
      </p>
      <div className="options">
        {options.map(([m, title, sub]) => (
          <button type="button" key={m} className={'option' + (mode === m ? ' on' : '')} onClick={() => pick(m)}>
            <strong>{title}</strong>
            <small>{sub}</small>
          </button>
        ))}
      </div>

      {mode === 'plan' && (
        <div className="note">
          <strong>Coming soon.</strong> ChatGPT and Claude are opening their paid plans to outside apps, but only to apps they approve. We'll add
          "Sign in with ChatGPT / Claude" here once the app is approved. For now, pick the free Gemini key or skip.
        </div>
      )}

      {(mode === 'free' || mode === 'key') && (
        <>
          {mode === 'key' && (
            <div className="choices">
              {PROVIDERS.filter((p) => !p.free).map((p) => (
                <button
                  type="button"
                  key={p.id}
                  className={'choice' + (ai.provider === p.id ? ' on' : '')}
                  onClick={() => (setStatus(null), onChange({ provider: p.id as AIProvider, apiKey: '', model: '' }))}
                >
                  {p.name}
                </button>
              ))}
            </div>
          )}
          {info && (
            <div className="howto">
              <strong>How to get your {info.name} key</strong>
              <ol>
                {info.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
              <a href={info.keyUrl} target="_blank" rel="noreferrer">
                Open {info.name} keys page ↗
              </a>
            </div>
          )}
          <label>
            Paste your key
            <div className="key-row">
              <input
                type={showKey ? 'text' : 'password'}
                value={ai.apiKey}
                onChange={(e) => (setStatus(null), onChange({ ...ai, apiKey: e.target.value }))}
                placeholder="Your API key"
                autoComplete="off"
                spellCheck={false}
              />
              <button type="button" className="btn ghost" onClick={() => setShowKey(!showKey)}>
                {showKey ? 'Hide' : 'Show'}
              </button>
              <button type="button" className="btn ghost" disabled={!ai.apiKey.trim() || status?.kind === 'busy'} onClick={test}>
                Test
              </button>
            </div>
          </label>
          {status && <p className={'status ' + status.kind}>{status.text}</p>}
          <p className="hint small">Your key is saved only on this device and is sent only to {info?.name ?? 'the AI service'}.</p>
          <details className="advanced">
            <summary>Advanced</summary>
            <label>
              Model <span className="opt">(leave empty for {info?.defaultModel})</span>
              <input value={ai.model} onChange={(e) => onChange({ ...ai, model: e.target.value })} placeholder={info?.defaultModel} />
            </label>
          </details>
        </>
      )}
    </fieldset>
  )
}
