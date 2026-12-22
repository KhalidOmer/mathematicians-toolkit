import { useState } from 'react'
import type { Course, Profile } from '../../types'
import { newId } from '../../store'
import { aiEnabled, providerInfo } from '../../ai'
import { putFile, getFile } from '../../files'
import { autoDateLessons } from '../../schedule'
import { extract, fileToText, type Extracted } from '../../syllabus'

interface Props {
  course: Course
  profile: Profile
  onApply: (c: Course) => void
  onClose: () => void
}

type Stage = { kind: 'pick' } | { kind: 'reading'; msg: string } | { kind: 'review'; data: Extracted } | { kind: 'error'; msg: string }

export default function SyllabusImport({ course, profile, onApply, onClose }: Props) {
  const hasAI = aiEnabled(profile.ai)
  const [useAI, setUseAI] = useState(hasAI)
  const [stage, setStage] = useState<Stage>({ kind: 'pick' })
  const [pasted, setPasted] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [keepFile, setKeepFile] = useState(true)
  const existing = course.materials.find((m) => m.kind === 'syllabus' && m.fileId)
  // review selections
  const [pick, setPick] = useState<{ lessons: boolean[]; events: boolean[]; homework: boolean[] }>({ lessons: [], events: [], homework: [] })
  const [replace, setReplace] = useState(course.lessons.length === 0)

  const run = async (source: 'file' | 'paste' | 'existing') => {
    try {
      setStage({ kind: 'reading', msg: 'Reading the file…' })
      let text = pasted
      if (source === 'file' && file) text = await fileToText(file)
      if (source === 'existing' && existing?.fileId) {
        const blob = await getFile(existing.fileId)
        if (!blob) throw new Error('The saved syllabus file was not found on this device.')
        text = await fileToText(new File([blob], existing.fileName, { type: blob.type }))
      }
      if (text.trim().length < 20) throw new Error('No text found. If it is a scanned PDF, copy and paste the text instead.')
      setStage({ kind: 'reading', msg: useAI && hasAI ? `Asking ${providerInfo(profile.ai!.provider)?.name} to read it…` : 'Looking for weeks and topics…' })
      const data = await extract(profile.ai, text, course, useAI)
      setPick({ lessons: data.lessons.map(() => true), events: data.events.map(() => true), homework: data.homework.map(() => true) })
      setStage({ kind: 'review', data })
    } catch (e) {
      setStage({ kind: 'error', msg: (e as Error).message })
    }
  }

  const apply = async (data: Extracted) => {
    let c: Course = { ...course }
    const lessons = data.lessons.filter((_, i) => pick.lessons[i]).map((l) => ({ id: newId(), week: l.week, date: l.date, title: l.title, notes: '', done: false }))
    c.lessons = replace ? lessons : [...c.lessons, ...lessons]
    c.events = [...c.events, ...data.events.filter((_, i) => pick.events[i]).map((e) => ({ ...e, id: newId() }))]
    c.homework = [
      ...c.homework,
      ...data.homework.filter((_, i) => pick.homework[i]).map((h) => ({ id: newId(), title: h.title, due: h.due, notes: '', status: 'planned' as const })),
    ]
    if (file && keepFile) {
      const fileId = newId()
      await putFile(fileId, file)
      c.materials = [...c.materials, { id: newId(), kind: 'syllabus', title: 'Syllabus', url: '', fileId, fileName: file.name, size: file.size }]
    }
    if (data.textbook && !c.materials.some((m) => m.kind === 'textbook')) {
      c.materials = [...c.materials, { id: newId(), kind: 'textbook', title: data.textbook, url: '', fileId: null, fileName: '', size: 0 }]
    }
    c = autoDateLessons(c)
    onApply(c)
  }

  const toggle = (k: 'lessons' | 'events' | 'homework', i: number) => setPick((p) => ({ ...p, [k]: p[k].map((v, j) => (j === i ? !v : v)) }))

  return (
    <div className="modal-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-label="Add syllabus">
        <div className="modal-head">
          <h2>Add syllabus</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        {stage.kind === 'pick' && (
          <>
            <p className="hint">Upload the syllabus (PDF, Word or text) or paste it. The app finds the topics, exam dates and homework, and you check them before anything is added.</p>
            {existing && (
              <button className="btn ghost wide" onClick={() => run('existing')}>
                Read the saved syllabus ({existing.fileName})
              </button>
            )}
            <label className="drop">
              <input type="file" accept=".pdf,.docx,.txt,.md,text/plain,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              <span>{file ? file.name : 'Choose a PDF, Word or text file'}</span>
            </label>
            {file && (
              <label className="check">
                <input type="checkbox" checked={keepFile} onChange={(e) => setKeepFile(e.target.checked)} /> Also save the file in this course's Materials
              </label>
            )}
            <details>
              <summary className="muted">Or paste the text</summary>
              <textarea rows={6} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="Paste the syllabus text here" />
            </details>
            <div className="ai-line">
              {hasAI ? (
                <label className="check">
                  <input type="checkbox" checked={useAI} onChange={(e) => setUseAI(e.target.checked)} /> Use {providerInfo(profile.ai!.provider)?.name} to read it (best results)
                </label>
              ) : (
                <small className="muted">No AI connected, so the simple reader will look for a week-by-week table (Word files) or lines like "Week 3: …". Connect an AI in Edit profile for better results.</small>
              )}
            </div>
            <div className="actions">
              <button className="btn ghost" onClick={onClose}>
                Cancel
              </button>
              <button className="btn primary" disabled={!file && pasted.trim() === ''} onClick={() => run(file ? 'file' : 'paste')}>
                Read syllabus
              </button>
            </div>
          </>
        )}

        {stage.kind === 'reading' && (
          <div className="reading">
            <span className="spinner" />
            <p>{stage.msg}</p>
          </div>
        )}

        {stage.kind === 'error' && (
          <>
            <p className="status err">{stage.msg}</p>
            <div className="actions">
              <button className="btn ghost" onClick={onClose}>
                Close
              </button>
              <button className="btn primary" onClick={() => setStage({ kind: 'pick' })}>
                Try again
              </button>
            </div>
          </>
        )}

        {stage.kind === 'review' && (
          <>
            {stage.data.lessons.length + stage.data.events.length + stage.data.homework.length === 0 ? (
              <p className="status err">Nothing was found. {stage.data.usedAI ? 'Try pasting the schedule part only.' : 'Connect an AI in Edit profile, or paste the weekly schedule part.'}</p>
            ) : (
              <p className="hint">Untick anything you don't want, then add it to the course.</p>
            )}
            <div className="review">
              {stage.data.lessons.length > 0 && (
                <div>
                  <h3>Lessons ({pick.lessons.filter(Boolean).length})</h3>
                  {stage.data.lessons.map((l, i) => (
                    <label className="check" key={i}>
                      <input type="checkbox" checked={pick.lessons[i]} onChange={() => toggle('lessons', i)} />
                      {l.week != null && <span className="tag">Wk {l.week}</span>} {l.title}
                    </label>
                  ))}
                </div>
              )}
              {stage.data.events.length > 0 && (
                <div>
                  <h3>Exams and dates ({pick.events.filter(Boolean).length})</h3>
                  {stage.data.events.map((e, i) => (
                    <label className="check" key={i}>
                      <input type="checkbox" checked={pick.events[i]} onChange={() => toggle('events', i)} />
                      <span className="tag">{e.date}</span> {e.title}
                    </label>
                  ))}
                </div>
              )}
              {stage.data.homework.length > 0 && (
                <div>
                  <h3>Homework ({pick.homework.filter(Boolean).length})</h3>
                  {stage.data.homework.map((h, i) => (
                    <label className="check" key={i}>
                      <input type="checkbox" checked={pick.homework[i]} onChange={() => toggle('homework', i)} />
                      {h.title} {h.due && <span className="tag">due {h.due}</span>}
                    </label>
                  ))}
                </div>
              )}
            </div>
            {course.lessons.length > 0 && stage.data.lessons.length > 0 && (
              <label className="check">
                <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} /> Replace the {course.lessons.length} lessons already in this course
              </label>
            )}
            <div className="actions">
              <button className="btn ghost" onClick={() => setStage({ kind: 'pick' })}>
                Back
              </button>
              <button className="btn primary" onClick={() => apply(stage.data)}>
                Add to course
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
