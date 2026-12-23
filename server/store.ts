import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore, type Transaction } from 'firebase-admin/firestore'
import { getStorage } from 'firebase-admin/storage'
import { getAuth } from 'firebase-admin/auth'
import { gzipSync, gunzipSync } from 'node:zlib'
import { fresh, check, type Space } from '../src/domain.js'
import { member, processRequest, view, purge, type Identity, type RequestData } from './commands.js'
const env = process.env
export function services() {
  const emulator = env.FIRESTORE_EMULATOR_HOST && env.FIREBASE_AUTH_EMULATOR_HOST
  const app =
    getApps()[0] ||
    initializeApp(
      emulator
        ? { projectId: 'demo-rafa-deyi', storageBucket: 'demo-rafa-deyi.appspot.com' }
        : {
            credential: cert(
              JSON.parse(Buffer.from(env.FIREBASE_SERVICE_ACCOUNT_BASE64 || '', 'base64').toString()),
            ),
            projectId: env.VITE_FIREBASE_PROJECT_ID,
            storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
          },
    )
  const db = getFirestore(app)
  return { db, bucket: getStorage(app).bucket(), auth: getAuth(app), ref: db.doc('spaces/pareja') }
}
export async function read(tx: Transaction) {
  const { ref } = services()
  const first = await tx.get(ref)
  const n = Number(first.get('count') || 0)
  if (!n) return { s: fresh(), n }
  const chunks = [
    first,
    ...(await Promise.all(
      Array.from({ length: n - 1 }, (_, i) => tx.get(ref.collection('pages').doc(String(i + 1)))),
    )),
  ]
  return { s: JSON.parse(gunzipSync(Buffer.concat(chunks.map((c) => c.get('data')))).toString()) as Space, n }
}
export function write(tx: Transaction, s: Space, n: number) {
  const { ref } = services(),
    buf = gzipSync(JSON.stringify(s)),
    size = 750000,
    count = Math.ceil(buf.length / size)
  check(count < 12, 'El espacio se llenó. Exporta y depura los archivos.')
  for (let i = 0; i < Math.max(n, count); i++) {
    const r = i === 0 ? ref : ref.collection('pages').doc(String(i))
    if (i >= count) tx.delete(r)
    else tx.set(r, { count, data: buf.subarray(i * size, (i + 1) * size) })
  }
}
export async function perform(u: Identity, body: RequestData) {
  const { db } = services()
  return db.runTransaction(async (tx) => {
    const { s, n } = await read(tx)
    purge(s)
    if (body.action === 'read' && !s.access.length) return { setup: true }
    if (body.action === 'read' && member(s, u).uid) return view(s, u)
    if (body.action === 'read') body = { action: 'join', op: crypto.randomUUID() }
    const next = processRequest(s, u, body, env.SETUP_CODE)
    write(tx, next, n)
    return view(next, u)
  })
}
