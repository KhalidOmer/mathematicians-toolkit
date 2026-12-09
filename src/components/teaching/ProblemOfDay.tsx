import { useState } from 'react'
import type { Profile } from '../../types'
import { useCourses } from '../../store'
import { aiEnabled, providerInfo } from '../../ai'
import { aiProblem, setProblemOfDay, shuffleBank, useProblemOfDay } from '../../potd'
import { MathText } from '../Math'
import type { Problem } from '../../problems'

export default function ProblemOfDay({ profile, compact = false }: { profile: Profile; compact?: boolean }) {
  const p = useProblemOfDay(profile)
  const courses = useCourses(profile.id)
  const [show, setShow] = useState<'none' | 'hint' | 'answer'>('none')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const hasAI = aiEnabled(profile.ai)

  const fresh = async (level: Problem['level']) => {
    setErr('')
    setShow('none')
    if (!hasAI) return shuffleBank(profile.id, p, level)
    setBusy(true)
    try {
      setProblemOfDay(profile.id, await aiProblem(profile, courses, level))
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={'potd' + (compact ? ' compact' : '')}>
      <div className="potd-head">
        <h3>Problem of the day</h3>
        <span className="tag">{p.level === 'students' ? "Students' level" : 'Your level'}</span>
        {p.topic && <span className="muted small">{p.topic}</span>}
        {p.source === 'ai' && <span className="tag">AI</span>}
      </div>
      <div className="potd-statement">
        <MathText text={p.statement} />
      </div>
      {show !== 'none' && p.hint && (
        <p className="potd-hint">
          <strong>Hint:</strong> <MathText text={p.hint} />
        </p>
      )}
      {show === 'answer' && (
        <p className="potd-answer">
          <strong>Answer:</strong> <MathText text={p.answer} />
        </p>
      )}
      <div className="potd-actions">
        {show === 'none' && (
          <button className="btn ghost sm" onClick={() => setShow('hint')}>
            Hint
          </button>
        )}
        {show !== 'answer' && (
          <button className="btn ghost sm" onClick={() => setShow('answer')}>
            Show answer
          </button>
        )}
        <span className="spacer" />
        <button className="btn ghost sm" disabled={busy} onClick={() => fresh('students')}>
          {busy ? 'Thinking…' : 'New: students'}
        </button>
        <button className="btn ghost sm" disabled={busy} onClick={() => fresh('research')}>
          New: my level
        </button>
      </div>
      {err && <p className="status err">{err}</p>}
      {!compact && (
        <p className="hint small">
          {hasAI
            ? `"New" asks ${providerInfo(profile.ai!.provider)?.name} for a fresh problem; for students it uses the topic your class is on now.`
            : 'From the built-in problem bank. Connect an AI in Edit profile for fresh problems tied to your current lessons.'}
        </p>
      )}
    </div>
  )
}
