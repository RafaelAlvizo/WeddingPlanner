import type { IncomingMessage, ServerResponse } from 'node:http'
import { perform, read, services, write } from '../server/store.js'
import { member, purge, view, type Identity } from '../server/commands.js'
import { check, live, today, upcoming, type Space, retention } from '../src/domain.js'
import * as webpush from 'web-push'
import { createHash } from 'node:crypto'
const env = process.env
const digest = (x: string) => createHash('sha256').update(x).digest('hex')
async function identity(req: IncomingMessage): Promise<Identity> {
  const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1]
  check(token, 'Vuelve a iniciar sesión.')
  const user = await services()
    .auth.verifyIdToken(token)
    .catch(() => null)
  check(user?.email, 'Vuelve a iniciar sesión.')
  if (!env.FIREBASE_AUTH_EMULATOR_HOST) {
    const r = await fetch(
      'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + env.VITE_FIREBASE_API_KEY,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      },
    )
    const data = await r.json(),
      current = data.users?.[0]
    check(
      r.ok &&
        current?.localId === user.uid &&
        current.email === user.email &&
        !current.disabled &&
        Number(current.validSince) <= user.auth_time,
      'Vuelve a iniciar sesión.',
    )
  }
  return { uid: user.uid, email: user.email.toLowerCase(), name: user.name || user.email.split('@')[0] }
}
const send = (sub: webpush.PushSubscription, id: string) =>
  webpush.sendNotification(sub, JSON.stringify({ id }), {
    vapidDetails: {
      subject: 'https://' + env.VITE_FIREBASE_AUTH_DOMAIN,
      publicKey: env.VITE_VAPID_PUBLIC_KEY!,
      privateKey: env.VAPID_PRIVATE_KEY!,
    },
  })
async function daily() {
  const { db, ref, bucket } = services()
  const s = await db.runTransaction(async (tx) => {
    const { s, n } = await read(tx)
    if (purge(s).length) write(tx, s, n)
    return s
  })
  const rows = live(s)
  for (const doc of (await ref.collection('devices').get()).docs) {
    const { uid, sub, days } = doc.data()
    if (!s.access.some((a) => a.uid === uid && a.scope === 'owner')) {
      await doc.ref.delete()
      continue
    }
    const tasks = rows
      .filter((i) => (i.kind === 'task' && !i.done) || i.kind === 'event')
      .map((i) => ({
        ...i,
        date: i.date || rows.find((p) => p.id === i.project && i.kind === 'event')?.date,
        key: i.id,
      }))
    const events = [...tasks, ...upcoming(rows).map((d) => ({ ...d.expense, date: d.date, key: d.id }))]
    for (const item of events) {
      const zone = rows.find((p) => p.id === item.project)?.zone
      if (item.date !== today(zone, Date.now() + days * 86400000)) continue
      const mark = ref.collection('sent').doc(digest([doc.id, item.key, item.rev, item.date, days].join('|')))
      try {
        await mark.create({ time: Date.now() })
      } catch (e) {
        if ((e as { code: number }).code === 6) continue
        throw e
      }
      try {
        await send(sub, item.id)
      } catch (e) {
        await mark.delete()
        if ([404, 410].includes((e as { statusCode: number }).statusCode)) await doc.ref.delete()
      }
    }
  }
  const ids = new Set(s.items.flatMap((i) => i.files?.flatMap((f) => [f.id, f.thumb]) || []))
  const [files] = await bucket.getFiles({ prefix: 'private/' })
  for (const file of files)
    if (
      !ids.has(file.name.split('/')[1]) &&
      Date.parse(String(file.metadata.timeCreated)) < Date.now() - retention
    )
      await file.delete({ ignoreNotFound: true })
}
async function bodyOf(req: IncomingMessage & { body?: any }) {
  if (req.body) return typeof req.body === 'string' ? JSON.parse(req.body) : req.body
  const chunks: Buffer[] = []
  let size = 0
  for await (const b of req) {
    size += b.length
    check(size < 4400000, 'Archivo demasiado grande.')
    chunks.push(b)
  }
  return JSON.parse(Buffer.concat(chunks).toString())
}
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  function json(data: unknown) {
    res.end(JSON.stringify(data))
  }
  try {
    if (
      req.method === 'GET' &&
      env.CRON_SECRET &&
      req.headers.authorization === 'Bearer ' + env.CRON_SECRET
    ) {
      await daily()
      return json({ ok: true })
    }
    check(req.method === 'POST', 'Método no válido.')
    const u = await identity(req),
      body = await bodyOf(req)
    const { db, bucket, ref } = services()
    if (['upload', 'download', 'subscribe', 'unsubscribe', 'test'].includes(body.action)) {
      const s: Space = await db.runTransaction(async (tx) => (await read(tx)).s)
      purge(s)
      const a = member(s, u)
      if (body.action === 'download' || body.action === 'upload') {
        const { id, index } = body
        check(
          /^[0-9a-f-]{36}$/.test(id) && Number.isInteger(index) && index >= 0 && index < 200,
          'Archivo inválido.',
        )
        const object = bucket.file('private/' + id + '/' + index)
        if (body.action === 'upload') {
          check(a.scope === 'owner', 'Sin permiso.')
          const bytes = Buffer.from(body.data, 'base64')
          check(bytes.length <= 2600000, 'Fragmento demasiado grande.')
          try {
            await object.save(bytes, { resumable: false, preconditionOpts: { ifGenerationMatch: 0 } })
          } catch (e) {
            if (Number((e as { code: number }).code) !== 412) throw e
          }
          return json({ ok: true })
        }
        check(
          view(s, u).items.some((i) => i.files?.some((f) => f.id === id || f.thumb === id)),
          'Sin acceso al archivo.',
        )
        const [bytes] = await object.download()
        res.setHeader('Content-Type', 'application/octet-stream')
        return res.end(bytes)
      }
      check(a.scope === 'owner', 'Sin permiso.')
      const sub = body.sub,
        url = new URL(sub.endpoint)
      check(
        url.protocol === 'https:' &&
          !url.port &&
          !url.username &&
          !url.password &&
          /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/.test(
            url.hostname,
          ),
        'Proveedor de avisos incompatible.',
      )
      const device = ref.collection('devices').doc(digest(u.uid + url.href))
      if (body.action === 'unsubscribe') await device.delete()
      else if (body.action === 'test') await send(sub, '')
      else await device.set({ sub, uid: u.uid, days: Math.min(30, Math.max(0, Number(body.days) || 0)) })
      return json({ ok: true })
    }
    return json(await perform(u, body))
  } catch (err) {
    const message = (err as Error).message || ''
    const known =
      /^(No tienes|Verifica|Vuelve|Código|Solo |Sin |La |Las |Alguien|Ya |Selecciona|Distribuye|Saldo|Importe|Una |El |Escribe|Completa|Revisa|Invitado|Falta|Para |Vincula|No puedes|Proveedor|Método|Archivo|Total|Acción|Registro|Reembolso|Asignación|No hay|Fragmento|Solicitud)/.test(
        message,
      )
    res.statusCode = message === 'Vuelve a iniciar sesión.' ? 401 : known ? 403 : 500
    if (!known)
      console.error(
        'Error de API',
        (err as { code: string }).code || 'interno',
        env.FIRESTORE_EMULATOR_HOST ? message : '',
      )
    json({ error: known ? message : 'No se pudo completar la operación. Intenta otra vez.' })
  }
}
