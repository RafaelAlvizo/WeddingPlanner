import test from 'node:test'
import assert from 'node:assert/strict'
import { perform, services } from '../server/store.ts'
import { balances, blank, uid, type Space } from '../src/domain.ts'

test(
  'Dos usuarios no consumen el mismo saldo. Reenviar la operación no la duplica.',
  {
    skip:
      process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080' ||
      process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099',
  },
  async () => {
    process.env.SETUP_CODE = 'demo'
    const { ref } = services()
    const r = { name: 'Rafa', email: 'r@test.invalid', uid: 'r' },
      d = { name: 'Deyi', email: 'd@test.invalid', uid: 'd' }
    const first = await ref.get()
    if (first.exists) throw Error('Inicia la prueba con el emulador vacío.')
    await perform(r, { action: 'claim', code: 'demo', op: uid() })
    await assert.rejects(perform(d, { action: 'read', op: uid() }))
    await perform(r, {
      action: 'invite',
      access: { email: d.email, scope: 'owner', project: 'boda' },
      op: uid(),
    })
    await perform(d, { action: 'read', op: uid() })
    const x = blank('expense', 'boda', { amount: 15000 })
    const part = { fund: 'Rafa', location: 'Banco', amount: 10000 }
    const money = blank('saving', 'boda', { amount: 10000, parts: [part] })
    const deposit = { action: 'save', op: uid(), items: [money, x] }
    await Promise.all([perform(r, deposit), perform(r, deposit)])
    const results = await Promise.allSettled(
      [r, d].map((u) =>
        perform(u, {
          action: 'save',
          op: uid(),
          items: [
            blank('payment', 'boda', { expense: x.id, amount: 8000, parts: [{ ...part, amount: -8000 }] }),
          ],
        }),
      ),
    )
    assert.equal(results.filter((p) => p.status === 'fulfilled').length, 1)
    const s = (await perform(r, { action: 'read', op: uid() })) as Space
    assert.equal(balances(s.items).total, 2000)
    const read = await fetch(
      'http://127.0.0.1:8080/v1/projects/demo-rafa-deyi/databases/(default)/documents/spaces/pareja',
    )
    assert.equal(read.status, 403)
    await ref.delete()
  },
)
