import { useMemo, useState } from 'react'
import { save } from '../../storage'
import type { Profile } from '../../types'
import { useCourses } from '../../store'
import { aiEnabled, askAI, providerInfo } from '../../ai'
import { courseStatus, progress } from '../../schedule'
import { go } from '../../useHashRoute'
import { MathText } from '../Math'
import { GENERATORS, makeWorksheet, worksheetTex, type WsProblem } from '../../worksheetGen'
import { loadDocs, newDoc, openInOverleaf, saveDocs } from '../../latexDocs'

type Source = 'ai' | 'builtin'
type Difficulty = 'easy' | 'mixed' | 'hard'

const SYSTEM = `You write classroom worksheets for a mathematics professor. Reply with JSON only:
{"problems":[{"statement": string, "answer": string}]}
Use LaTeX inside $...$ for all math (use \\displaystyle for integrals and sums). Problems must be correct, varied, self-contained,
and ordered from easier to harder. Answers are short final answers (with +C for indefinite integrals).`

export default function WorksheetTool({ profile }: { profile: Profile }) {
  const courses = useCourses(profile.id).filter((c) => courseStatus(c) !== 'finished')
  const hasAI = aiEnabled(profile.ai)
  const [source, setSource] = useState<Source>(hasAI ? 'ai' : 'builtin')
  const [courseId, setCourseId] = useState(courses[0]?.id ?? '')
  const course = courses.find((c) => c.id === courseId)
  const [topic, setTopic] = useState(() => (course ? (progress(course).next?.title ?? '') : ''))
  const [skills, setSkills] = useState<string[]>(['parts', 'pf'])
  const [count, setCount] = useState(8)
  const [difficulty, setDifficulty] = useState<Difficulty>('mixed')
  const [title, setTitle] = useState('Worksheet')
  const [withKey, setWithKey] = useState(true)
  const [seed, setSeed] = useState(() => Date.now() % 100000)
  const [aiProblems, setAiProblems] = useState<WsProblem[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const builtin = useMemo(() => makeWorksheet(skills, count, seed), [skills, count, seed])
  const problems = source === 'ai' ? (aiProblems ?? []) : builtin
  const courseName = course ? `${course.name}${course.code ? ` (${course.code})` : ''}` : ''

  const generateAI = async () => {
    if (!profile.ai || !topic.trim()) return
    setBusy(true)
    setErr('')
    try {
      const prompt = `Course: ${courseName || 'undergraduate mathematics'}. Topic: ${topic}. Number of problems: ${count}. Difficulty: ${difficulty}.`
      const raw = await askAI(profile.ai, prompt, SYSTEM)
      const j = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1))
      const list = (j.problems ?? []).filter((p: WsProblem) => p && p.statement).map((p: WsProblem) => ({ statement: String(p.statement), answer: String(p.answer ?? '') }))
      if (list.length === 0) throw new Error('The AI returned no problems. Try again.')
      setAiProblems(list)
    } catch (e) {
      setErr((e as Error).message.startsWith('Unexpected') ? 'The AI reply could not be read. Try again.' : (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const tex = () => worksheetTex(title, courseName, problems, withKey)
  const toWriter = () => {
    const d = newDoc(title, tex())
    saveDocs([d, ...loadDocs()])
    save('mt.latex.mode', 'doc')
    go('teaching', 'latex')
  }

  const toggleSkill = (id: string) => setSkills((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  return (
    <section>
      <button className="back no-print" onClick={() => go('teaching')}>
        ← My teaching
      </button>
      <div className="page-head no-print">
        <h1>Worksheet generator</h1>
        <div className="seg">
          <button className={source === 'ai' ? 'on' : ''} onClick={() => setSource('ai')}>
            With AI
          </button>
          <button className={source === 'builtin' ? 'on' : ''} onClick={() => setSource('builtin')}>
            Built-in
          </button>
        </div>
      </div>

      <div className="ws-layout">
        <div className="panel-card ws-form no-print">
          <label>
            Title
            <input value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          {courses.length > 0 && (
            <label>
              Course
              <select
                value={courseId}
                onChange={(e) => {
                  setCourseId(e.target.value)
                  const c = courses.find((x) => x.id === e.target.value)
                  if (c && source === 'ai') setTopic(progress(c).next?.title ?? topic)
                }}
              >
                <option value="">None</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {source === 'ai' ? (
            hasAI ? (
              <>
                <label>
                  Topic
                  <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. 7.3 Trigonometric substitution" />
                </label>
                <div className="choices">
                  {(['easy', 'mixed', 'hard'] as Difficulty[]).map((d) => (
                    <button key={d} type="button" className={'choice' + (difficulty === d ? ' on' : '')} onClick={() => setDifficulty(d)}>
                      {d[0].toUpperCase() + d.slice(1)}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="note">
                No AI connected. Connect one in Edit profile to make worksheets on any topic, or use <strong>Built-in</strong>.
              </div>
            )
          ) : (
            <div>
              <p className="hint">Skills to practise</p>
              {(['Calculus II', 'Pre-calculus'] as const).map((group) => (
                <div key={group} className="skill-group">
                  <small className="muted">{group}</small>
                  {GENERATORS.filter((g) => g.course === group).map((g) => (
                    <label key={g.id} className="check">
                      <input type="checkbox" checked={skills.includes(g.id)} onChange={() => toggleSkill(g.id)} /> {g.name}
                    </label>
                  ))}
                </div>
              ))}
            </div>
          )}

          <label>
            Number of problems: <strong>{count}</strong>
            <input type="range" min={3} max={20} value={count} onChange={(e) => setCount(Number(e.target.value))} />
          </label>
          <label className="check">
            <input type="checkbox" checked={withKey} onChange={(e) => setWithKey(e.target.checked)} /> Include answer key
          </label>

          {source === 'ai' ? (
            <button className="btn primary" disabled={!hasAI || !topic.trim() || busy} onClick={generateAI}>
              {busy ? `Asking ${providerInfo(profile.ai?.provider ?? 'none')?.name ?? 'AI'}…` : aiProblems ? 'Make a new set' : 'Make worksheet'}
            </button>
          ) : (
            <button className="btn primary" disabled={skills.length === 0} onClick={() => setSeed(Date.now() % 100000)}>
              New numbers
            </button>
          )}
          {err && <p className="status err">{err}</p>}
          {source === 'ai' && aiProblems && <p className="hint small">AI-written: check the answers before handing it out.</p>}
        </div>

        <div className="ws-preview-wrap">
          {problems.length > 0 && (
            <div className="toolbar no-print">
              <button className="btn ghost sm" onClick={() => window.print()}>
                Print / save PDF
              </button>
              <button className="btn ghost sm" onClick={toWriter}>
                Edit in LaTeX writer
              </button>
              <button className="btn ghost sm" onClick={() => openInOverleaf(tex(), title)}>
                Compile in Overleaf ↗
              </button>
            </div>
          )}
          <div className="ws-paper print-area">
            {problems.length === 0 ? (
              <p className="muted no-print">{source === 'ai' ? 'Enter a topic and press "Make worksheet".' : 'Pick at least one skill.'}</p>
            ) : (
              <>
                <div className="ws-head">
                  <strong>{courseName || 'Worksheet'}</strong>
                  <span>{title}</span>
                </div>
                <div className="ws-name">
                  Name: <span className="line" /> Date: <span className="line short" />
                </div>
                <ol className="ws-list">
                  {problems.map((p, i) => (
                    <li key={i}>
                      <MathText text={p.statement} />
                    </li>
                  ))}
                </ol>
                {withKey && (
                  <div className="ws-key">
                    <h3>Answer key</h3>
                    <ol>
                      {problems.map((p, i) => (
                        <li key={i}>
                          <MathText text={p.answer} />
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
