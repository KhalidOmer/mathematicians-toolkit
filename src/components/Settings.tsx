import { useEffect, useState } from 'react'
import type { Links, Profile } from '../types'
import { DEFAULT_THEME, THEMES } from '../theme'
import { currentData, saveProfile, useCourses, useList } from '../store'
import { buildICS, cachedGoogleEvents, connectGoogle, disconnectGoogle, downloadICS, eventDate, fetchGoogleEvents, googleToken } from '../calendar'
import { fmtWhen } from '../schedule'
import { crcLink, crcTemplate } from '../crc'
import PageIcon from './PageIcon'

interface InstallPrompt extends Event {
  prompt(): Promise<void>
}
let deferred: InstallPrompt | null = null
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  deferred = e as InstallPrompt
})

function randomTopic() {
  const a = new Uint8Array(9)
  crypto.getRandomValues(a)
  return 'mt-' + Array.from(a, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 16)
}

function CopyField({ value, label }: { value: string; label: string }) {
  const [ok, setOk] = useState(false)
  return (
    <div className="copy-field">
      <span className="muted small">{label}</span>
      <code>{value}</code>
      <button
        className="btn ghost sm"
        onClick={async () => {
          await navigator.clipboard.writeText(value)
          setOk(true)
          setTimeout(() => setOk(false), 1500)
        }}
      >
        {ok ? 'Copied ✓' : 'Copy'}
      </button>
    </div>
  )
}

export default function Settings({ profile }: { profile: Profile }) {
  const links = profile.links ?? {}
  const setLinks = (patch: Partial<Links>) => saveProfile({ ...profile, links: { ...links, ...patch } })
  const courses = useCourses(profile.id)
  const deadlines = useList('deadlines', profile.id)
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches
  const [canInstall, setCanInstall] = useState(!!deferred)
  const [testMsg, setTestMsg] = useState('')
  const [gMsg, setGMsg] = useState('')
  const [gEvents, setGEvents] = useState(cachedGoogleEvents())
  const [clientId, setClientId] = useState(links.googleClientId ?? '')
  const [crc, setCrc] = useState(links.crcUrl ?? '')
  const topic = links.ntfyTopic ?? ''
  const [topicText, setTopicText] = useState(topic)
  const setTopic = (t: string) => (setTopicText(t), setLinks({ ntfyTopic: t }))
  const appUrl = location.href.split('#')[0]

  useEffect(() => {
    const on = () => setCanInstall(true)
    window.addEventListener('beforeinstallprompt', on)
    return () => window.removeEventListener('beforeinstallprompt', on)
  }, [])
  const test = async () => {
    setTestMsg('Sending…')
    try {
      const res = await fetch(`https://ntfy.sh/${topic}`, {
        method: 'POST',
        headers: { Title: 'Mathematicians Toolkit', Tags: 'triangular_ruler' },
        body: 'Test notification: your morning digest will arrive like this at 7:00.',
      })
      setTestMsg(res.ok ? 'Sent. Check your phone.' : `ntfy answered ${res.status}.`)
    } catch {
      setTestMsg('Could not reach ntfy.sh. Check your connection.')
    }
  }

  const connect = async () => {
    setGMsg('')
    try {
      setLinks({ googleClientId: clientId.trim() })
      await connectGoogle(clientId.trim())
      setGEvents(await fetchGoogleEvents())
      setGMsg('Connected.')
    } catch (e) {
      setGMsg((e as Error).message)
    }
  }

  return (
    <section className="settings">
      <div className="page-head">
        <div className="card-head">
          <span className="card-icon"><PageIcon page="settings" size={20} /></span>
          <h1>Settings and connections</h1>
        </div>
      </div>

      <div className="panel-card">
        <h3>🎨 Colours</h3>
        <div className="themes">
          {THEMES.map((t) => {
            const on = (profile.theme ?? DEFAULT_THEME) === t.id
            return (
              <button key={t.id} className={'theme-pick' + (on ? ' on' : '')} onClick={() => saveProfile({ ...profile, theme: t.id })} aria-pressed={on}>
                <span className="theme-swatch" style={{ background: t.paper }}>
                  <span style={{ background: t.frame }} />
                  <span style={{ background: t.accent }} />
                </span>
                {t.name}
              </button>
            )
          })}
        </div>
      </div>

      <div className="panel-card">
        <h3>📱 Use it as an app on your phone</h3>
        {standalone ? (
          <p>You're using the installed app. ✓</p>
        ) : (
          <>
            {canInstall && (
              <button className="btn primary" onClick={() => deferred?.prompt()}>
                Install app
              </button>
            )}
            <ul className="howto">
              <li>
                <strong>iPhone (Safari):</strong> tap Share, then <em>Add to Home Screen</em>.
              </li>
              <li>
                <strong>Android (Chrome):</strong> tap ⋮, then <em>Install app</em> (or <em>Add to Home screen</em>).
              </li>
              <li>
                <strong>Laptop (Chrome or Edge):</strong> click the install icon at the right end of the address bar.
              </li>
            </ul>
            <p className="muted small">The app works offline once installed. Your data stays on each device. Use the backup below to move it between laptop and phone.</p>
          </>
        )}
      </div>

      <div className="panel-card">
        <h3>🔔 Morning digest on your phone (7:00)</h3>
        <p>Every morning you get a notification with the problem of the day, new arXiv papers in your interests, math news and "on this day".</p>
        <ol className="howto">
          <li>
            Install the free <strong>ntfy</strong> app (
            <a href="https://apps.apple.com/app/ntfy/id1625396347" target="_blank" rel="noreferrer">
              iPhone
            </a>
            ,{' '}
            <a href="https://play.google.com/store/apps/details?id=io.heckel.ntfy" target="_blank" rel="noreferrer">
              Android
            </a>
            ). No account needed.
          </li>
          <li>
            In ntfy, tap <em>+</em> and subscribe to your private topic:
            {topic ? (
              <CopyField label="Topic" value={topic} />
            ) : (
              <button className="btn primary sm" onClick={() => setTopic(randomTopic())}>
                Create my topic
              </button>
            )}
            <button className="btn ghost sm" onClick={test} disabled={!topic}>
              Send a test notification
            </button>{' '}
            <span className="small">{testMsg}</span>
          </li>
          <li>
            In your GitHub repository, open <em>Settings → Secrets and variables → Actions</em>, and add:
            {topic && <CopyField label="Secret NTFY_TOPIC" value={topic} />}
            <CopyField label="Variable DIGEST_INTERESTS" value={profile.researchInterests.join('; ') || profile.field} />
            <CopyField label="Variable APP_URL" value={appUrl} />
            <CopyField label="Variable DIGEST_TZ" value={profile.timezone || 'Asia/Dubai'} />
          </li>
          <li>
            That's it. The "Morning digest" workflow prepares the message during the day and ntfy delivers it at the next 7:00, so the first one arrives tomorrow or the day after. To try it now, open the repository's <em>Actions</em> tab, pick <em>Morning digest</em>, then <em>Run workflow</em>.
          </li>
        </ol>
        <p className="muted small">Keep the topic name private: anyone who knows it can read the notifications. Use "New topic" if you ever share it by mistake.</p>
        <p className="small">Use the same topic on your laptop and your phone. If you already made one on another device, paste it here:</p>
        <div className="add-row">
          <input value={topicText} onChange={(e) => setTopicText(e.target.value)} placeholder="mt-…" aria-label="ntfy topic from another device" autoComplete="off" />
          <button className="btn ghost" onClick={() => setTopic(topicText.trim())} disabled={!/^[\w-]{1,64}$/.test(topicText.trim()) || topicText.trim() === topic}>
            Use this topic
          </button>
        </div>
        {topic && (
          <button className="link small" onClick={() => setTopic(randomTopic())}>
            New topic
          </button>
        )}
      </div>

      <div className="panel-card">
        <h3>📅 Calendar</h3>
        <p>
          <strong>Put your classes and deadlines in Google Calendar:</strong> download the calendar file, then in Google Calendar open <em>Settings → Import & export → Import</em>. Do it again
          after big changes. Re-importing updates the same events instead of duplicating them.
        </p>
        <div className="toolbar">
          <button className="btn primary" onClick={() => downloadICS(buildICS(courses, deadlines), 'math-toolkit-calendar')} disabled={!courses.length && !deadlines.length}>
            Download calendar file (.ics)
          </button>
          <a className="btn ghost" href="https://calendar.google.com/calendar/r/settings/export" target="_blank" rel="noreferrer">
            Open Google Calendar import ↗
          </a>
        </div>
        <p className="muted small">
          Includes {courses.length} course{courses.length === 1 ? '' : 's'} (weekly classes, exams, homework due dates, holidays) and {deadlines.filter((d) => !d.done).length} research
          deadline{deadlines.length === 1 ? '' : 's'}.
        </p>

        <details className="gcal">
          <summary>
            <strong>Show your Google Calendar events in the app</strong> (optional, one-time setup)
          </summary>
          <p className="small">
            Your next Google Calendar event then appears in the top bar. Google requires every website to have its own "client ID" for this. It's free and takes about 10
            minutes:
          </p>
          <ol className="howto small">
            <li>
              Go to{' '}
              <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer">
                Google Cloud Console → Credentials
              </a>{' '}
              (sign in with your Gmail) and create a project.
            </li>
            <li>
              Enable the <em>Google Calendar API</em> (APIs &amp; Services → Library).
            </li>
            <li>
              Set up the <em>OAuth consent screen</em>: External, add your own Gmail as a test user.
            </li>
            <li>
              Create credentials → <em>OAuth client ID</em> → <em>Web application</em>. Under <em>Authorized JavaScript origins</em> add <code>{location.origin}</code>.
            </li>
            <li>Paste the client ID here and connect:</li>
          </ol>
          <div className="add-row">
            <input value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="1234567890-abc….apps.googleusercontent.com" aria-label="Google client ID" />
            <button className="btn primary" onClick={connect} disabled={!clientId.trim().endsWith('.apps.googleusercontent.com')}>
              {googleToken() ? 'Refresh' : 'Connect'}
            </button>
          </div>
          {gMsg && <p className="small">{gMsg}</p>}
          {gEvents.length > 0 && (
            <>
              <p className="small">
                <strong>Next events from Google:</strong>
              </p>
              <ul className="plain-list small">
                {gEvents.slice(0, 5).map((e) => (
                  <li key={e.id}>
                    {fmtWhen(eventDate(e))} · {e.title}
                  </li>
                ))}
              </ul>
              <button
                className="link small"
                onClick={() => {
                  disconnectGoogle()
                  setGEvents([])
                  setGMsg('Disconnected.')
                }}
              >
                Disconnect
              </button>
            </>
          )}
          <p className="muted small">Read-only access. Sign-in lasts about an hour per visit. Use Refresh to update the events, which are remembered in between.</p>
        </details>
      </div>

      <div className="panel-card">
        <h3>🗂 CRC and course file app</h3>
        <p className="small">
          The <em>Course file</em> and <em>Prepare CRC</em> buttons on each course page open your <strong>Course File</strong> desktop app (version 1.1 or newer) at that
          page, with the course filled in. Open the desktop app once the normal way and it registers itself; nothing to set here.
        </p>
        <p className="muted small">
          To use a different app or website instead, put its address below. You can use <code>{'{code}'}</code>, <code>{'{name}'}</code>, <code>{'{term}'}</code>,{' '}
          <code>{'{id}'}</code> and <code>{'{page}'}</code>, e.g. <code>{'https://my-crc-app.example/course/{code}'}</code>. Leave it empty for the desktop app.
        </p>
        <div className="add-row">
          <input value={crc} onChange={(e) => setCrc(e.target.value)} placeholder="Empty = Course File desktop app" aria-label="CRC app address" />
          <button className="btn primary" onClick={() => setLinks({ crcUrl: crc.trim() })} disabled={crc.trim() === (links.crcUrl ?? '')}>
            Save
          </button>
        </div>
        {courses[0] && (
          <p className="muted small">
            Example for {courses[0].name}: <code>{crcLink(crcTemplate(links.crcUrl), courses[0])}</code>
          </p>
        )}
        <p className="muted small">Each course page can also download its course data (.json) for the CRC app to import.</p>
      </div>

      <Backup />
    </section>
  )
}

function Backup() {
  const [msg, setMsg] = useState('')
  const exportAll = () => {
    const data: Record<string, string> = {}
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!
      if (k.startsWith('mt.')) data[k] = localStorage.getItem(k)!
    }
    const [key, current] = currentData()
    data[key] = current
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'mathematicians-toolkit', version: 1, at: new Date().toISOString(), data })], { type: 'application/json' }))
    a.download = `math-toolkit-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
  }
  const importAll = async (f: File) => {
    try {
      const j = JSON.parse(await f.text())
      if (j.app !== 'mathematicians-toolkit' || typeof j.data !== 'object') throw new Error('This is not a Mathematician\'s Toolkit backup.')
      if (!confirmReplace()) return
      for (const [k, v] of Object.entries(j.data as Record<string, string>)) if (k.startsWith('mt.')) localStorage.setItem(k, v)
      location.reload()
    } catch (e) {
      setMsg((e as Error).message)
    }
  }
  return (
    <div className="panel-card">
      <h3>💾 Backup and move your data</h3>
      <p className="small">
        Everything you enter is stored in this browser only. To move it to your phone or another computer, download a backup here and restore it there. Uploaded files
        (syllabus PDFs) are not included.
      </p>
      <div className="toolbar">
        <button className="btn ghost" onClick={exportAll}>
          Download backup
        </button>
        <label className="btn ghost file-btn">
          Restore from backup…
          <input type="file" accept="application/json,.json" onChange={(e) => e.target.files?.[0] && importAll(e.target.files[0])} hidden />
        </label>
      </div>
      {msg && <p className="status err small">{msg}</p>}
      <p className="muted small">AI keys are included in the backup, so keep the file private.</p>
    </div>
  )
}

// Restoring replaces this device's data; ask in a plain confirm only on explicit restore.
function confirmReplace() {
  return window.confirm('Restore this backup? It replaces the data in this browser.')
}
