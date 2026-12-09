// Files (syllabus, textbook PDFs…) are kept on this device in IndexedDB,
// which holds much more than localStorage. Swap for cloud storage later.

const DB = 'mt-files'
const STORE = 'files'

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const req = run(db.transaction(STORE, mode).objectStore(STORE))
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function putFile(id: string, file: Blob): Promise<void> {
  await tx('readwrite', (s) => s.put(file, id))
}

export function getFile(id: string): Promise<Blob | undefined> {
  return tx('readonly', (s) => s.get(id) as IDBRequest<Blob | undefined>)
}

export async function deleteFile(id: string): Promise<void> {
  await tx('readwrite', (s) => s.delete(id))
}

export async function openFile(id: string, name: string) {
  const blob = await getFile(id)
  if (!blob) throw new Error('File not found on this device.')
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.target = '_blank'
  if (!/\.pdf$/i.test(name)) a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export const formatSize = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`)
