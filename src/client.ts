import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { uid, type Asset } from './domain'
const env = import.meta.env
export const demo = env.DEV && env.MODE === 'emulator'
const app = initializeApp({
  apiKey: demo ? 'demo-key' : env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: demo ? 'demo-rafa-deyi' : env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID,
})
export const auth = getAuth(app)
auth.languageCode = 'es'
if (demo) connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
if (!demo && env.VITE_FIREBASE_MEASUREMENT_ID && env.VITE_ANALYTICS === 'true') {
  import('firebase/analytics').then(async (mod) => {
    if (await mod.isSupported()) mod.getAnalytics(app)
  })
}
export async function api(body: object, binary = false) {
  const token = await auth.currentUser?.getIdToken()
  if (!token) throw Error('Vuelve a iniciar sesión.')
  const res = await fetch('/api/planner', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(body),
  })
  if (res.ok && binary) return res.blob()
  const payload = await res.json().catch(() => {
    const detail = res.headers.get('x-vercel-error') || 'HTTP ' + res.status
    throw Error('No se pudo abrir el espacio (' + detail + '). Intenta de nuevo en un momento.')
  })
  if (!res.ok || payload.error) throw Error(payload.error || 'Intenta de nuevo.')
  return payload
}
export const message = (error: unknown) =>
  error instanceof TypeError
    ? 'No hay conexión. Tu formulario sigue abierto.'
    : error instanceof Error
      ? error.message
      : 'Vuelve a intentarlo.'
const chunk = 2400000
function encoded(b: Blob) {
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1])
    r.onerror = reject
    r.readAsDataURL(b)
  })
}
async function sendFile(file: Blob, id: string, progress: (n: number) => void) {
  for (let i = 0; i < Math.max(1, Math.ceil(file.size / chunk)); i++) {
    const data = await encoded(file.slice(i * chunk, (i + 1) * chunk))
    await api({ action: 'upload', id, index: i, data })
    progress(Math.min(99, Math.round((((i + 1) * chunk) / Math.max(1, file.size)) * 100)))
  }
}
const previews = new Map<string, Blob>()
auth.onAuthStateChanged(() => previews.clear())
export async function upload(file: File, id: string, progress: (n: number) => void): Promise<Asset> {
  if (file.size > 200 * chunk) throw Error('El máximo es 480 MB por archivo.')
  await sendFile(file, id, progress)
  const result: Asset = { name: file.name, type: file.type, size: file.size, id }
  if (file.type.startsWith('image/')) {
    if (previews.size >= 12) previews.delete(previews.keys().next().value!)
    previews.set(id, file)
    try {
      const bitmap = await createImageBitmap(file),
        canvas = document.createElement('canvas')
      const scale = Math.min(1, 560 / Math.max(bitmap.width, bitmap.height))
      canvas.width = bitmap.width * scale
      canvas.height = bitmap.height * scale
      canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      bitmap.close()
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.8))
      if (blob) {
        const key = uid()
        await sendFile(blob, key, () => {})
        result.thumb = key
      }
    } catch {
      /* El original se conserva aunque el navegador no decodifique el formato. */
    }
  }
  return result
}
export async function download(file: Asset, small = false) {
  if (previews.has(file.id) && !small) return previews.get(file.id)!
  const id = small && file.thumb ? file.thumb : file.id
  const parts: Blob[] = []
  for (let i = 0; i < (id === file.id ? Math.max(1, Math.ceil(file.size / chunk)) : 1); i++)
    parts.push(await api({ action: 'download', id, index: i }, true))
  return new Blob(parts, { type: id === file.id ? file.type : 'image/jpeg' })
}
export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export function pref(key: string, value?: string) {
  const k = (auth.currentUser?.uid || '') + ':' + key
  if (value != null) localStorage.setItem(k, value)
  return localStorage.getItem(k) || ''
}
