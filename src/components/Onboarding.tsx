import Logo from './Logo'
import { useState } from 'react'
import type { Profile, ProblemLevel, TeachingLevel } from '../types'
import { newId, saveProfile } from '../store'
import { NO_AI } from '../ai'
import AIStep from './AIStep'

const FIELDS = [
  'Algebra',
  'Analysis',
  'Combinatorics & graph theory',
  'Geometry & topology',
  'Number theory',
  'Probability & statistics',
  'Applied mathematics',
  'Logic & foundations',
  'Mathematics education',
  'Other',
]

const SUGGESTIONS: Record<string, string[]> = {
  Algebra: ['Group theory', 'Ring theory', 'Graphs of algebraic structures', 'Commutative algebra', 'Representation theory'],
  'Combinatorics & graph theory': ['Algebraic graph theory', 'Graphs of groups and rings', 'Spectral graph theory', 'Extremal combinatorics'],
  Analysis: ['Functional analysis', 'Harmonic analysis', 'PDEs', 'Complex analysis'],
  'Geometry & topology': ['Algebraic topology', 'Differential geometry', 'Knot theory'],
  'Number theory': ['Analytic number theory', 'Algebraic number theory', 'Elliptic curves'],
  'Probability & statistics': ['Stochastic processes', 'Random graphs', 'Bayesian statistics'],
  'Applied mathematics': ['Numerical analysis', 'Optimization', 'Mathematical biology'],
  'Logic & foundations': ['Model theory', 'Set theory', 'Computability'],
  'Mathematics education': ['Calculus teaching', 'Proof writing', 'Assessment'],
  Other: [],
}

const guessTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Dubai'

function blank(): Profile {
  const now = new Date().toISOString()
  return {
    id: newId(),
    createdAt: now,
    updatedAt: now,
    name: '',
    title: '',
    institution: '',
    field: '',
    researchInterests: [],
    teachingLevel: 'undergraduate',
    readingMinutes: 25,
    problemLevel: 'mix',
    timezone: guessTz(),
    digestTime: '07:00',
    ai: { ...NO_AI },
  }
}

const STEPS = ['About you', 'Your research', 'Your teaching', 'Your daily routine', 'Your AI'] as const

interface Props {
  initial?: Profile
  onDone: () => void
  onCancel?: () => void
}

export default function Onboarding({ initial, onDone, onCancel }: Props) {
  const [p, setP] = useState<Profile>(initial ? { ...initial, ai: initial.ai ?? { ...NO_AI } } : blank())
  const [step, setStep] = useState(0)
  const [interest, setInterest] = useState('')
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((x) => ({ ...x, [k]: v }))

  const addInterest = (raw: string) => {
    const v = raw.trim()
    if (v && !p.researchInterests.includes(v)) set('researchInterests', [...p.researchInterests, v])
    setInterest('')
  }
  const removeInterest = (v: string) => set('researchInterests', p.researchInterests.filter((x) => x !== v))

  const canNext = step === 0 ? p.name.trim().length > 0 : step === 1 ? p.field !== '' : true
  const last = step === STEPS.length - 1

  const next = () => {
    if (!canNext) return
    if (last) {
      saveProfile({ ...p, name: p.name.trim(), title: p.title.trim(), institution: p.institution.trim() })
      onDone()
    } else setStep(step + 1)
  }

  return (
    <div className="onboard">
      <div className="onboard-card">
        <div className="brand brand-lg">
          <Logo size={42} dark /> Mathematician's Toolkit
        </div>
        <p className="muted">
          {initial ? 'Edit your profile.' : 'Welcome! A few quick questions to set up your dashboard.'}
        </p>

        <ol className="steps" aria-label="Progress">
          {STEPS.map((s, i) => (
            <li key={s} className={i === step ? 'current' : i < step ? 'done' : ''}>
              <span>{i + 1}</span>
              <em>{s}</em>
            </li>
          ))}
        </ol>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            next()
          }}
        >
          {step === 0 && (
            <fieldset>
              <legend>About you</legend>
              <label>
                Your name
                <input autoFocus value={p.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Khalid" required />
              </label>
              <div className="row">
                <label>
                  Title <span className="opt">(optional)</span>
                  <select value={p.title} onChange={(e) => set('title', e.target.value)}>
                    <option value="">None</option>
                    <option>Dr.</option>
                    <option>Prof.</option>
                    <option>Mr.</option>
                    <option>Ms.</option>
                  </select>
                </label>
                <label className="grow">
                  University or school <span className="opt">(optional)</span>
                  <input value={p.institution} onChange={(e) => set('institution', e.target.value)} />
                </label>
              </div>
            </fieldset>
          )}

          {step === 1 && (
            <fieldset>
              <legend>Your research</legend>
              <p className="hint">Pick your main field. Your research feed and reading suggestions will follow it.</p>
              <div className="choices">
                {FIELDS.map((f) => (
                  <button type="button" key={f} className={'choice' + (p.field === f ? ' on' : '')} onClick={() => set('field', f)}>
                    {f}
                  </button>
                ))}
              </div>
              <label>
                Research interests <span className="opt">(add as many as you like)</span>
                <div className="chip-input">
                  {p.researchInterests.map((r) => (
                    <span key={r} className="chip">
                      {r}
                      <button type="button" aria-label={`Remove ${r}`} onClick={() => removeInterest(r)}>
                        ×
                      </button>
                    </span>
                  ))}
                  <input
                    value={interest}
                    onChange={(e) => setInterest(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault()
                        addInterest(interest)
                      }
                    }}
                    onBlur={() => addInterest(interest)}
                    placeholder="Type and press Enter"
                  />
                </div>
              </label>
              {(SUGGESTIONS[p.field] ?? []).filter((s) => !p.researchInterests.includes(s)).length > 0 && (
                <div className="suggest">
                  <span className="muted">Suggestions:</span>
                  {SUGGESTIONS[p.field]
                    .filter((s) => !p.researchInterests.includes(s))
                    .map((s) => (
                      <button type="button" key={s} className="chip chip-add" onClick={() => addInterest(s)}>
                        + {s}
                      </button>
                    ))}
                </div>
              )}
            </fieldset>
          )}

          {step === 2 && (
            <fieldset>
              <legend>Your teaching</legend>
              <p className="hint">What level do you mostly teach? You'll add your actual courses in the Teaching section.</p>
              <div className="choices">
                {(
                  [
                    ['undergraduate', 'Undergraduate'],
                    ['graduate', 'Graduate'],
                    ['both', 'Both'],
                    ['none', "I don't teach right now"],
                  ] as [TeachingLevel, string][]
                ).map(([v, l]) => (
                  <button type="button" key={v} className={'choice' + (p.teachingLevel === v ? ' on' : '')} onClick={() => set('teachingLevel', v)}>
                    {l}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          {step === 3 && (
            <fieldset>
              <legend>Your daily routine</legend>
              <label>
                Daily reading time: <strong>{p.readingMinutes} min</strong>
                <input type="range" min={10} max={60} step={5} value={p.readingMinutes} onChange={(e) => set('readingMinutes', Number(e.target.value))} />
              </label>
              <p className="hint">Problem of the day should be at…</p>
              <div className="choices">
                {(
                  [
                    ['mine', 'My level'],
                    ['students', "My students' level"],
                    ['mix', 'Mix it up'],
                  ] as [ProblemLevel, string][]
                ).map(([v, l]) => (
                  <button type="button" key={v} className={'choice' + (p.problemLevel === v ? ' on' : '')} onClick={() => set('problemLevel', v)}>
                    {l}
                  </button>
                ))}
              </div>
              <div className="row">
                <label>
                  Daily digest ready at
                  <input type="time" value={p.digestTime} onChange={(e) => set('digestTime', e.target.value)} />
                </label>
                <label className="grow">
                  Time zone
                  <input value={p.timezone} onChange={(e) => set('timezone', e.target.value)} list="tz-list" />
                  <datalist id="tz-list">
                    {['Asia/Dubai', 'Europe/London', 'America/New_York', 'Africa/Khartoum', 'Asia/Riyadh', 'UTC'].map((z) => (
                      <option key={z} value={z} />
                    ))}
                  </datalist>
                </label>
              </div>
            </fieldset>
          )}

          {step === 4 && <AIStep ai={p.ai ?? NO_AI} onChange={(ai) => set('ai', ai)} />}

          <div className="actions">
            {step > 0 ? (
              <button type="button" className="btn ghost" onClick={() => setStep(step - 1)}>
                Back
              </button>
            ) : onCancel ? (
              <button type="button" className="btn ghost" onClick={onCancel}>
                Cancel
              </button>
            ) : (
              <span />
            )}
            <button type="submit" className="btn primary" disabled={!canNext}>
              {last ? (initial ? 'Save' : 'Open my dashboard') : 'Next'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
