import { test } from 'node:test'
import assert from 'node:assert/strict'
import { processRequest, view, purge, type RequestData } from '../server/commands.ts'
import {
  assign,
  balances,
  blank,
  estimate,
  fresh,
  live,
  retention,
  seats,
  statement,
  sum,
  uid,
  type Item,
  type Shape,
} from '../src/domain.ts'
const r = { uid: 'r', email: 'r@example.com', name: 'Rafa' },
  d = { uid: 'd', email: 'd@example.com', name: 'Deyi' }
function init() {
  let space = processRequest(fresh(), r, { action: 'claim', op: uid(), code: 'test' }, 'test')
  const run = (req: Partial<RequestData>) =>
    (space = processRequest(space, r, { op: uid(), action: 'save', ...req }))
  return {
    run,
    save: (...items: Item[]) => run({ items }),
    get s() {
      return space
    },
  }
}
const line = (fund: string, n: number) => ({ fund, amount: n * 100, location: 'Banco' })
const add = (fund: string, n: number) => blank('saving', 'boda', { parts: [line(fund, n)], amount: n * 100 })
test('US01, US13 · identidad, permiso por correo y revocación', () => {
  const a = init()
  assert.throws(() => view(a.s, d))
  const x = blank('event', 'boda', { title: 'Cena' }),
    access = { email: d.email, project: 'boda', scope: 'schedule' }
  a.save(x, add('Rafa', 100))
  a.run({ action: 'invite', access })
  const joined = processRequest(a.s, d, { action: 'join', op: uid() })
  assert.equal(view(joined, d).me?.uid, d.uid)
  assert.deepEqual(
    view(a.s, d).items.map((i) => i.title),
    ['Cena'],
  )
  assert.throws(() => processRequest(a.s, d, { op: uid(), action: 'save', items: [x] }))
  a.run({ action: 'revoke', access })
  assert.throws(() => view(a.s, d))
  a.run({ action: 'invite', access: { ...access, scope: 'owner' } })
  assert.equal(view(a.s, d).items.length, 3)
  assert.throws(() =>
    a.run({ action: 'invite', access: { ...access, scope: 'owner', email: 'z@example.com' } }),
  )
})
test('El correo invitado queda vinculado al primer UID, incluso al volver a guardar el permiso', () => {
  const a = init()
  const invite = {
    action: 'invite',
    access: { email: d.email.toUpperCase(), project: 'boda', scope: 'owner' },
  }
  a.run(invite)
  const joined = processRequest(a.s, d, { action: 'join', op: uid() })
  const updated = processRequest(joined, r, { ...invite, op: uid() })
  assert.equal(view(updated, d).me?.uid, d.uid)
  assert.throws(() => view(updated, { ...d, uid: 'otra-cuenta' }), /No tienes acceso/)
})
test('US02, US03, US06, US10 · contrato, anticipo, cancelación, recuperación y reversión', () => {
  const a = init(),
    bal = () => balances(live(a.s))
  a.save(
    ...['Rafa', 'Deyi', 'Conjunto'].map((f, i) => ({
      ...add(f, [10000, 5000, 20000][i]),
      kind: 'opening' as const,
    })),
  )
  assert.equal(bal().total, 3500000)
  a.save(add('Rafa', 2000))
  assert.equal(bal().total, 3700000)
  a.save(blank('transfer', 'boda', { amount: 700000, parts: [line('Rafa', -7000), line('Conjunto', 7000)] }))
  assert.deepEqual(bal().byFund, [500000, 500000, 2700000])
  const expense = blank('expense', 'boda', {
    amount: 1200000,
    dues: [{ date: '2027-01-01', id: 'due', title: 'Abono', amount: 1200000 }],
  })
  a.save(expense)
  const pay = blank('payment', 'boda', {
    amount: 400000,
    expense: expense.id,
    due: 'due',
    parts: [line('Deyi', -2000), line('Conjunto', -2000)],
  })
  const op = uid()
  a.run({ op, items: [pay] })
  a.run({ op, items: [pay] })
  assert.equal(bal().total, 3300000)
  assert.equal(statement(a.s.items, expense).pending[0].amount, 800000)
  const cancelled = { ...expense, rev: 1, amount: 100000, cancelled: true }
  a.save(cancelled)
  assert.equal(statement(a.s.items, cancelled).recover, 300000)
  const refund = blank('refund', 'boda', {
    expense: expense.id,
    amount: 300000,
    original: pay.id,
    parts: [line('Conjunto', 3000)],
  })
  a.save(refund)
  assert.deepEqual(bal().byFund, [500000, 300000, 2800000])
  assert.equal(bal().total, 3600000)
  assert.equal(statement(a.s.items, cancelled).remaining, 0)
  assert.throws(() => a.save({ ...refund, id: uid() }))
  a.run({ action: 'trash', id: expense.id })
  assert.equal(bal().total, 3700000)
  a.run({ action: 'restore', id: expense.id })
  assert.equal(bal().total, 3600000)
  assert.equal(
    sum(
      a.s.history.flatMap((i) => i.parts || []),
      (p) => p.amount,
    ),
    bal().total,
  )
  assert.equal(
    sum([...bal().locations.values()], (n) => n),
    bal().total,
  )
})
test('US07 · una distribución en montos conserva el residual', () => {
  const a = init(),
    goal = blank('goal', 'boda', { allocated: 6000000 }),
    x = blank('expense', 'boda')
  a.save(add('Rafa', 100000), goal, x)
  a.save(add('Rafa', 10000))
  assert.equal(balances(a.s.items).free, 5000000)
  const p = blank('payment', 'boda', {
    expense: x.id,
    goal: goal.id,
    amount: 800000,
    parts: [line('Rafa', -8000)],
  })
  a.save(p)
  assert.equal(a.s.items.find((i) => i.id === goal.id)?.allocated, 5200000)
  assert.equal(balances(a.s.items).total, 10200000)
  assert.throws(() => a.save({ ...p, id: uid(), amount: 20000000, parts: [line('Rafa', -200000)] }))
  assert.equal(balances(a.s.items).total, 10200000)
})
test('US04, US05, US10 · conflictos, ciclos y vencimiento exacto', () => {
  const a = init(),
    f = blank('folder', 'boda'),
    sub = blank('folder', 'boda', { parent: f.id }),
    n = blank('note', 'boda', { parent: sub.id })
  a.save(f, sub, n)
  assert.throws(() => a.save(n))
  assert.throws(() => a.save({ ...f, rev: 1, parent: sub.id }))
  a.run({ action: 'trash', id: f.id })
  const deleted = a.s.items.find((i) => i.id === n.id)!.deleted!
  assert.equal(purge(a.s, deleted + retention - 1).length, 0)
  assert.equal(purge(a.s, deleted + retention).length, 3)
})
test('US08, US09, US11 · 100 personas, versiones, asientos protegidos y exenciones', () => {
  const a = init()
  const guests = Array.from({ length: 100 }, (_, i) =>
    blank('guest', 'boda', { status: i < 80 ? 'Confirmado' : 'Por confirmar', excluded: i < 2 }),
  )
  const rate = blank('rate', 'boda', { status: 'Confirmados', unit: 80000 })
  assert.equal(estimate(rate, guests).cost, 6240000)
  rate.minimum = 80
  assert.equal(estimate(rate, guests).cost, 6400000)
  const plan = blank('plan', 'boda', {
    width: 20,
    height: 20,
    objects: Array.from(
      { length: 10 },
      (_, i) => ({ id: String(i), seats: Array.from({ length: 10 }, () => ({ guest: '' })) }) as Shape,
    ),
  })
  for (let i = 0; i < 10; i++)
    assign(
      plan,
      String(i),
      guests.slice(i * 10, i * 10 + 10).map((g) => g.id),
    )
  const copy = structuredClone(plan)
  copy.id = uid()
  assign(copy, '0', [guests[22].id], 0)
  assert.equal(seats(copy)[22].guest, guests[0].id)
  assert.equal(seats(plan)[0].guest, guests[0].id)
  assert.equal(new Set(seats(copy).map((s) => s.guest)).size, 100)
  a.save(...guests, plan, copy)
  a.run({ action: 'trash', id: guests[0].id })
  const edited = structuredClone(a.s.items.find((i) => i.id === plan.id)!)
  assign(edited, '0', [guests[42].id], 0)
  a.save(edited)
  a.run({ action: 'restore', id: guests[0].id })
  assert.equal(seats(a.s.items.find((i) => i.id === plan.id))[0].guest, guests[42].id)
  assert.equal(seats(a.s.items.find((i) => i.id === copy.id))[22].guest, guests[0].id)
})
