import { readFile } from 'node:fs/promises'
import JSZip from 'jszip'
import { balances, check, live, seats, type Space } from '../src/domain.ts'
import { read, services, write } from '../server/store.ts'

// La herramienta de verificación solo admite emuladores en la interfaz local.
Object.assign(process.env, {
  FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080',
  FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
  FIREBASE_STORAGE_EMULATOR_HOST: '127.0.0.1:9199',
})
const path = process.argv[2]
check(path, 'Indica la ruta al ZIP del espacio completo.')
const zip = await JSZip.loadAsync(await readFile(path), { checkCRC32: true })
const snapshot = JSON.parse(await zip.file('respaldo.json')!.async('string'))
const manifest = JSON.parse(await zip.file('manifiesto.json')!.async('string'))
check(
  snapshot.schema === 1 &&
    !snapshot.project &&
    snapshot.access.some((a: { scope: string }) => a.scope === 'owner'),
  'La prueba requiere el espacio completo en formato v1.',
)
const s: Space = { version: 1, history: snapshot.history, access: snapshot.access, items: snapshot.items }
const { ref, bucket, db } = services()
check(!(await ref.get()).exists, 'El emulador de destino debe estar vacío.')
const files = new Set<string>()
for (const i of s.items) {
  check(
    s.items.some((p) => p.id === i.project && p.kind === 'project'),
    'Falta el proyecto del registro.',
  )
  if (i.kind === 'plan')
    for (const seat of seats(i))
      if (seat.guest)
        check(
          s.items.some((g) => g.kind === 'guest' && g.id === seat.guest),
          'El asiento no tiene invitado en el respaldo.',
        )
  for (const f of i.files || []) {
    if (files.has(f.id)) continue
    check(/^[0-9a-f-]{36}$/.test(f.id), 'Identificador de archivo inválido.')
    const data = await zip.file(manifest.paths[f.id])!.async('nodebuffer')
    check(data.length === f.size, 'No coincide el tamaño del original.')
    for (let j = 0; j < Math.max(1, Math.ceil(data.length / 2400000)); j++) {
      const blob = bucket.file('private/' + f.id + '/' + j)
      const part = data.subarray(2400000 * j, 2400000 * (j + 1))
      await blob.save(part, { resumable: false })
      const [stored] = await blob.download()
      check(stored.equals(part), 'La copia de prueba no coincide con el original.')
    }
    files.add(f.id)
  }
}
await db.runTransaction(async (tx) => {
  check(!(await tx.get(ref)).exists, 'El destino ya no está vacío.')
  write(tx, s, 0)
})
const copy = await db.runTransaction(read)
check(JSON.stringify(copy.s) === JSON.stringify(s), 'La copia recuperada no coincide.')
console.log('Recuperación local verificada', {
  registros: copy.s.items.length,
  originales: files.size,
  saldoCentavos: balances(live(copy.s)).total,
})
