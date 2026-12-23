export const funds = ['Rafa', 'Deyi', 'Conjunto']
export const modules = ['Invitados', 'Plano', 'Proveedores', 'Cronograma', 'Ideas', 'Tareas']
export const decisions = ['Idea', 'En discusión', 'Aprobada', 'Confirmada', 'Descartada']
export const taskStages = ['Por hacer', 'En curso', 'Hecha']
export const assignees = ['Sin asignar', 'Rafa', 'Deyi', 'Ambos']
export function stageOf(task: Item) {
  return task.done ? 'Hecha' : task.status === 'En curso' ? 'En curso' : 'Por hacer'
}
export function setStage(task: Item, status: string): Item {
  return { ...task, status, done: status === 'Hecha' }
}
export const types = {
  project: 'Proyecto',
  saving: 'Ahorro',
  opening: 'Saldo inicial',
  transfer: 'Transferencia',
  expense: 'Gasto',
  payment: 'Pago',
  refund: 'Reembolso',
  goal: 'Meta',
  folder: 'Carpeta',
  note: 'Nota',
  idea: 'Idea',
  file: 'Fotos o archivo',
  guest: 'Invitado',
  vendor: 'Proveedor',
  task: 'Tarea',
  event: 'Actividad',
  plan: 'Plano',
  rate: 'Tarifa',
  shortcut: 'Acceso directo',
}
export type Kind = keyof typeof types
export type Asset = { id: string; name: string; size: number; type: string; thumb?: string }
export type Part = { fund: string; location: string; amount: number }
export type Due = { id: string; title: string; date: string; amount: number }
export type Seat = { guest: string; x?: number; y?: number; label?: string; angle?: number }
export type Shape = {
  id: string
  type: string
  name: string
  x: number
  y: number
  w: number
  h: number
  angle: number
  color: string
  alt: string
  round: boolean
  locked?: boolean
  seats: Seat[]
  intensity: number
  effect?: string
  pattern?: boolean
  points?: string
}
export type Comment = { by: string; time: number; text: string }
export type Item = {
  id: string
  kind: Kind
  project: string
  title: string
  rev: number
  by: string
  time: number
  created?: number
  deleted?: number
  groupDelete?: string
  files?: Asset[]
  comments?: Comment[]
  checks?: { text: string; done: boolean }[]
  parent?: string
  notes?: string
  body?: string
  link?: string
  pin?: boolean
  status?: string
  date?: string
  hour?: string
  end?: string
  place?: string
  person?: string
  done?: boolean
  related?: string
  modules?: string[]
  zone?: string
  archived?: boolean
  position?: number
  active?: string
  amount?: number | null
  category?: string
  vendor?: string
  goal?: string
  allocated?: number
  consumed?: number
  draft?: boolean
  parts?: Part[]
  method?: string
  prior?: boolean
  expense?: string
  original?: string
  dues?: Due[]
  due?: string
  cancelled?: boolean
  expected?: number
  guestLists?: { id: string; title: string }[]
  guestList?: string
  group?: string
  minor?: boolean
  excluded?: boolean
  diet?: string
  invited?: boolean
  phone?: string
  contact?: string
  unit?: number
  minimum?: number
  objects?: Shape[]
  width?: number
  height?: number
  polygon?: string
  background?: string
  opacity?: number
  bgWidth?: number
  bgAngle?: number
  bgHide?: boolean
  seatsBefore?: { plan: string; table: string; index: number }[]
  order?: number
  reason?: string
  label?: string
}
export type Access = {
  email: string
  scope: string
  project: string
  comment?: boolean
  names?: boolean
  uid?: string
}
export type Entry = {
  at: number
  by: string
  action: string
  id: string
  project: string
  kind: string
  title: string
  parts?: Part[]
  op: string
}
export type Space = { items: Item[]; history: Entry[]; access: Access[]; me?: Access; version: number }
export const uid = () => crypto.randomUUID() as string
export const retention = 15 * 86400000
export function fresh(): Space {
  return {
    version: 1,
    items: [
      {
        id: 'boda',
        title: 'Boda',
        kind: 'project',
        project: 'boda',
        modules,
        zone: 'America/Mazatlan',
        by: 'Sistema',
        time: 0,
        rev: 1,
      },
    ],
    access: [],
    history: [],
  }
}
export function blank(kind: Kind, project: string, extra: Partial<Item> = {}): Item {
  return { id: uid(), kind, project, title: '', rev: 0, by: '', time: 0, ...extra }
}
export const live = (s: Space) => s.items.filter((i) => !i.deleted)
export function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message)
}
export const money = (c?: number | null) =>
  c == null
    ? 'Por confirmar'
    : (c / 100).toLocaleString('es-MX', {
        style: 'currency',
        currency: 'MXN',
        minimumFractionDigits: c % 100 ? 2 : 0,
        maximumFractionDigits: 2,
      })
export function cents(input: string) {
  if (!input.trim()) return null
  const value = input.replace(/[$,\s]/g, '')
  check(/^\d+(\.\d{0,2})?$/.test(value), 'Usa un importe positivo de hasta dos decimales.')
  const n = Math.round(Number(value) * 100)
  check(Number.isSafeInteger(n), 'Importe demasiado grande.')
  return n
}
export const clean = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
export const sum = <T>(xs: T[], fn: (x: T) => number) => xs.reduce((s, x) => s + fn(x), 0)
export const today = (zone = 'America/Mazatlan', t = Date.now()) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(t)
export const dateText = (d?: string, long = false) =>
  d
    ? new Date(d + 'T12:00').toLocaleDateString('es-MX', {
        day: 'numeric',
        month: long ? 'long' : 'short',
        year: 'numeric',
      })
    : 'Sin fecha'
export const stamp = (n: number) =>
  new Date(n).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
export const isMove = (x: Item) => ['opening', 'saving', 'transfer', 'payment', 'refund'].includes(x.kind)
export const entries = (x: Item) => (x.draft || x.prior || !isMove(x) ? [] : x.parts || [])
export function balances(items: Item[]) {
  const locations = new Map<string, number>(),
    buckets = new Map<string, number>(),
    byFund = funds.map(() => 0)
  for (const x of items)
    if (!x.deleted)
      for (const p of entries(x)) {
        const key = p.fund + ' · ' + p.location
        locations.set(p.location, (locations.get(p.location) || 0) + p.amount)
        buckets.set(key, (buckets.get(key) || 0) + p.amount)
        byFund[funds.indexOf(p.fund)] += p.amount
      }
  const total = sum(byFund, (v) => v)
  return {
    total,
    byFund,
    locations,
    buckets,
    free:
      total -
      sum(
        items.filter((i) => !i.deleted && i.kind === 'goal'),
        (i) => i.allocated || 0,
      ),
  }
}
export function statement(items: Item[], x: Item) {
  const moves = items.filter(
    (i) => !i.deleted && i.expense === x.id && !i.draft && ['payment', 'refund'].includes(i.kind),
  )
  const paid = sum(moves, (i) => (i.amount || 0) * (i.kind === 'refund' ? -1 : 1)),
    remaining = x.amount == null ? null : Math.max(0, x.amount - paid)
  const recover = x.amount == null ? 0 : Math.max(0, paid - x.amount)
  const status = x.draft
    ? 'Borrador'
    : x.cancelled
      ? 'Cancelado'
      : recover
        ? 'Por recuperar'
        : remaining == null
          ? 'Sin monto'
          : remaining === 0
            ? 'Pagado'
            : paid
              ? 'Parcial'
              : 'Pendiente'
  const dues = (x.cancelled || x.draft ? [] : x.dues || [])
    .map((d) => ({
      ...d,
      amount: Math.max(
        0,
        d.amount -
          sum(
            moves.filter((m) => m.due === d.id),
            (m) => (m.amount || 0) * (m.kind === 'refund' ? -1 : 1),
          ),
      ),
    }))
    .sort((a, b) => a.date.localeCompare(b.date))
  let available = remaining ?? Infinity
  const pending = dues
    .map((d) => {
      const amount = Math.min(d.amount, available)
      available -= amount
      return { ...d, amount }
    })
    .filter((d) => d.amount > 0)
  return { paid, remaining, recover, status, moves, pending }
}
export const upcoming = (items: Item[]) =>
  items
    .filter((i) => i.kind === 'expense' && !i.deleted)
    .flatMap((x) => statement(items, x).pending.map((d) => ({ ...d, expense: x })))
    .sort((a, b) => a.date.localeCompare(b.date))
export const seats = (plan?: Item) =>
  (plan?.objects || []).flatMap((t) => t.seats.map((s, index) => ({ guest: s.guest, index, table: t })))
export function assign(plan: Item, tableId: string, people: string[], index?: number) {
  const t = plan.objects?.find((v) => v.id === tableId)
  check(t, 'Selecciona una mesa.')
  for (const g of people) {
    const old = seats(plan).find((s) => s.guest === g && g)
    const target = t.seats[index ?? t.seats.findIndex((s) => !s.guest)]
    check(target, 'No quedan sillas libres. Agrega otra silla.')
    if (old) old.table.seats[old.index].guest = target.guest
    target.guest = g
  }
}
export function estimate(rate: Item, items: Item[]) {
  const people = items.filter(
    (i) =>
      !i.deleted &&
      i.project === rate.project &&
      i.kind === 'guest' &&
      i.status !== 'No asistirá' &&
      (rate.status !== 'Confirmados' || i.status === 'Confirmado'),
  )
  const billable = people.filter((i) => !i.excluded).length
  return {
    people: people.length,
    billable,
    cost: (rate.amount || 0) + (rate.unit || 0) * Math.max(rate.minimum || 0, billable),
  }
}
export function path(items: Item[], i?: Item) {
  const list: Item[] = []
  while (i && !list.includes(i)) {
    list.unshift(i)
    const parent: string | undefined = i.parent
    i = items.find((v) => v.id === parent)
  }
  return list
}
export const getPlan = (items: Item[], project: Item) =>
  items.find((i) => i.kind === 'plan' && i.project === project.id && i.id === project.active) ||
  items.find((i) => i.kind === 'plan' && i.project === project.id)
export function preview(space: Space, a: Access): Space {
  const items = live(space).filter((i) => i.project === a.project)
  const rows = items.filter((i) =>
    a.scope === 'schedule'
      ? i.kind === 'event'
      : path(items, i).some((v) => v.id === a.scope) &&
        ['note', 'idea', 'file', 'folder', 'plan'].includes(i.kind),
  )
  const named = new Set(rows.filter((i) => i.kind === 'plan').flatMap((p) => seats(p).map((s) => s.guest)))
  const result = rows.map((i) => {
    const row = {
      ...i,
      comments: a.comment ? i.comments : undefined,
      by: 'Pareja',
      related: undefined,
      vendor: undefined,
      groupDelete: undefined,
    }
    if (i.kind === 'plan' && !a.names)
      row.objects = i.objects?.map((t) => ({
        ...t,
        seats: t.seats.map((s) => ({ ...s, guest: s.guest ? 'ocupada' : '' })),
      }))
    return row
  })
  const view: Item[] = result
  if (a.names)
    for (const i of items)
      if (i.kind === 'guest' && named.has(i.id))
        view.push({ kind: 'guest', id: i.id, title: i.title, project: i.project, rev: 0, by: '', time: 0 })
  return { items: view, version: space.version, access: [], history: [], me: a }
}
