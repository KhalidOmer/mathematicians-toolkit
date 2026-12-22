import { useStorageFull } from '../storage'
import { go } from '../useHashRoute'

export default function StorageWarning() {
  if (!useStorageFull()) return null
  return (
    <div className="storage-warning" role="alert">
      <span>
        <strong>Your last change was not saved.</strong> This browser's storage is full. Keep this page open, download a backup, then delete old items you no longer need.
      </span>
      <button className="btn ghost sm" onClick={() => go('settings')}>
        Go to backup
      </button>
    </div>
  )
}
