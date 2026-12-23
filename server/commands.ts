import {
  balances,
  check,
  entries,
  funds,
  isMove,
  live,
  path,
  preview,
  retention,
  seats,
  statement,
  sum,
  types,
  type Access,
  type Item,
  type Space,
} from '../src/domain.js'

export type Identity = { email: string; uid: string; name: string }
export type RequestData = {
  action: string
  op: string
  items?: Item[]
  id?: string
  text?: string
  access?: Access
  code?: string
}
export function member(s: Space, u: Identity) {
  const a = s.access.find((v) => v.email === u.email && (!v.uid || v.uid === u.uid))
  check(a, 'No tienes acceso. Pide una invitación para este correo.')
  return a
}
export function view(s: Space, u: Identity) {
  const a = member(s, u)
  return a.scope === 'owner' ? { ...s, me: a } : preview(s, a)
}
const valid = (n: unknown) => Number.isSafeInteger(n) && Number(n) >= 0
const conflict = 'Alguien modificó este registro. Actualiza y compara los cambios o guarda una copia.'
function validate(s: Space) {
  const rows = live(s)
  const b = balances(rows)
  check(Number.isSafeInteger(b.total), 'Total fuera de rango.')
  for (const [key, value] of b.buckets)
    check(
      value >= 0,
      'Saldo insuficiente en ' + key + '. Cambia el origen, agrega ahorro o guarda un borrador.',
    )
  for (const x of rows) {
    check(
      rows.some((p) => p.kind === 'project' && p.id === x.project),
      'El proyecto no existe.',
    )
    if (x.parent) {
      const parent = rows.find((i) => i.id === x.parent)
      check(
        parent?.kind === 'folder' && parent.project === x.project && !path(rows, parent).includes(x),
        'No puedes mover una carpeta dentro de sí misma ni elegir una ruta inexistente.',
      )
    }
    if (x.amount != null) check(valid(x.amount), 'Importe inválido.')
    if (x.kind === 'goal') check(valid(x.allocated || 0), 'Asignación no válida.')
    if (x.kind === 'project') new Intl.DateTimeFormat('es-MX', { timeZone: x.zone || 'America/Mazatlan' })
    if (x.kind === 'expense') {
      for (const d of x.dues || [])
        check(d.date && valid(d.amount) && d.amount > 0, 'Completa la fecha y el importe del vencimiento.')
      check(statement(rows, x).paid >= 0, 'Reembolso mayor al pago.')
    }
    if (isMove(x) && !x.draft) {
      check(x.amount && x.amount > 0 && x.parts?.length, 'Falta el importe o el origen.')
      const parts = x.parts
      for (const p of parts)
        check(
          funds.includes(p.fund) && p.location && Number.isSafeInteger(p.amount) && p.amount !== 0,
          'Verifica el fondo, la ubicación y los importes.',
        )
      const debit = sum(parts, (p) => Math.max(0, -p.amount)),
        credit = sum(parts, (p) => Math.max(0, p.amount))
      check(
        debit === (['transfer', 'payment'].includes(x.kind) ? x.amount : 0) &&
          credit === (x.kind === 'payment' ? 0 : x.amount),
        'La suma de las partes debe coincidir con el importe.',
      )
      if (x.kind === 'transfer')
        check(
          parts.length === 2 && (parts[0].fund !== parts[1].fund || parts[0].location !== parts[1].location),
          'Selecciona un destino diferente.',
        )
      if (['payment', 'refund'].includes(x.kind))
        check(
          rows.some((i) => i.kind === 'expense' && i.id === x.expense && i.project === x.project && !i.draft),
          'Vincula el movimiento a un gasto vigente.',
        )
      if (x.kind === 'refund') {
        const pay = rows.find(
          (p) => p.kind === 'payment' && p.id === x.original && p.expense === x.expense && !p.draft,
        )
        check(
          pay &&
            sum(
              rows.filter((i) => i.kind === 'refund' && !i.draft && i.original === pay.id),
              (i) => i.amount!,
            ) <= pay.amount!,
          'Las devoluciones superan el pago original o falta el pago.',
        )
      }
    }
    if (x.kind === 'plan') {
      check(x.width && x.height && x.width > 0 && x.height > 0, 'Revisa las dimensiones del lugar.')
      const taken = seats(x)
        .map((p) => p.guest)
        .filter(Boolean)
      check(new Set(taken).size === taken.length, 'Una persona solo puede ocupar una silla.')
      for (const id of taken)
        check(
          rows.some((g) => g.kind === 'guest' && g.id === id && g.project === x.project),
          'Invitado no disponible. Actualiza el plano.',
        )
    }
  }
}
export function processRequest(
  original: Space,
  u: Identity,
  req: RequestData,
  setup?: string,
  now = Date.now(),
) {
  const s = structuredClone(original)
  const { op, action } = req
  check(typeof op === 'string' && /^[\w-]{8,100}$/.test(op), 'Solicitud inválida.')
  if (!s.access.length) {
    check(action === 'claim' && setup && req.code === setup, 'Código de apertura incorrecto.')
    s.access.push({ email: u.email, scope: 'owner', project: '', uid: u.uid })
  }
  const me = member(s, u)
  if (s.history.some((e) => e.op === op)) return s
  me.uid = u.uid
  const row = (id?: string) => s.items.find((v) => v.id === id)
  function log(verb: string, x?: Item, reverse = false) {
    s.history.unshift({
      op,
      at: now,
      by: u.name,
      action: verb,
      id: x?.id || '',
      project: x?.project || '',
      kind: x?.kind || 'access',
      title: x?.title || '',
      parts: x ? entries(x).map((p) => ({ ...p, amount: p.amount * (reverse ? -1 : 1) })) : [],
    })
  }
  function touch(x: Item) {
    x.rev++
    x.time = now
    x.by = u.name
  }
  function consume(x: Item, undo = false) {
    if (x.kind !== 'payment' || x.draft || x.prior) return
    const goal = row(x.goal)
    if (goal && goal.kind === 'goal') {
      const delta = undo ? -(x.consumed || 0) : Math.min(goal.allocated || 0, x.amount || 0)
      goal.allocated = (goal.allocated || 0) - delta
      if (!undo) x.consumed = delta
      touch(goal)
    }
  }
  if (action === 'join') {
    log('aceptó la invitación')
  } else if (action === 'comment') {
    const x = row(req.id)
    check(
      x &&
        !x.deleted &&
        (me.scope === 'owner' ||
          (me.comment && preview(s, me).items.some((i) => i.id === x.id && i.kind !== 'guest'))),
      'Sin permiso para comentar.',
    )
    check(req.text?.trim() && req.text.length < 8000, 'Escribe un comentario.')
    x.comments = [...(x.comments || []), { by: u.name, time: now, text: req.text! }]
    touch(x)
    log('comentó', x)
  } else {
    check(me.scope === 'owner', 'Solo la pareja puede hacer cambios.')
    switch (action) {
      case 'claim':
        log('abrió el espacio')
        break

      case 'invite':
      case 'revoke': {
        const a = req.access!
        const email = a.email.trim().toLowerCase()
        check(
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email !== u.email,
          'Escribe el correo de otra persona.',
        )
        const boundUid = s.access.find((v) => v.email === email)?.uid
        s.access = s.access.filter((v) => v.email !== email)
        if (action === 'invite') {
          if (a.scope === 'owner')
            check(
              !s.access.some((v) => v.scope === 'owner' && v.email !== u.email),
              'Ya hay dos personas con acceso completo.',
            )
          else
            check(
              a.scope === 'schedule' ||
                live(s).some(
                  (i) =>
                    i.id === a.scope &&
                    i.project === a.project &&
                    ['folder', 'idea', 'file', 'note', 'plan'].includes(i.kind),
                ),
              'Selecciona un elemento disponible.',
            )
          s.access.push({
            email,
            uid: boundUid,
            project: a.project,
            scope: a.scope,
            comment: !!a.comment,
            names: !!a.names,
          })
        }
        log((action === 'invite' ? 'invitó a ' : 'revocó el acceso de ') + email)
        break
      }
      case 'save': {
        check(req.items?.length && req.items.length <= 250, 'No hay cambios.')
        let allocated = false
        for (const input of req.items) {
          const x = structuredClone(input)
          check(/^[\w-]{1,100}$/.test(x.id) && Object.hasOwn(types, x.kind), 'Registro inválido.')
          const prev = row(x.id)
          check(!prev?.deleted && (prev?.rev || 0) === x.rev && (!prev || prev.kind === x.kind), conflict)
          if (prev && isMove(prev) && !prev.draft) {
            check(
              prev.kind === 'payment' && x.kind === 'payment' && !x.draft,
              'Para corregirlo, revierte el movimiento y registra uno nuevo.',
            )
            consume(prev, true)
            log('revirtió para corregir', prev, true)
          }
          if (x.kind === 'project') x.project = x.id
          if (x.kind === 'goal' && x.allocated !== (prev?.allocated || 0)) allocated = true
          if (x.kind === 'payment' && !x.draft) {
            const expense = row(x.expense)
            if (expense?.draft) {
              expense.draft = false
              touch(expense)
            }
          }
          if (x.kind !== 'payment') x.prior = false
          if (isMove(x)) check(!x.prior || x.kind === 'payment', 'Registro inválido.')
          if (x.kind === 'guest' && !x.title.trim())
            x.title =
              'Invitado ' + String(1 + s.items.filter((i) => i.kind === 'guest').length).padStart(3, '0')
          x.title = x.title.trim() || x.files?.[0]?.name || types[x.kind] + ' sin nombre'
          x.created = prev?.created || now
          x.deleted = 0
          x.comments = prev?.comments || []
          x.consumed = 0
          touch(x)
          if (prev) s.items[s.items.indexOf(prev)] = x
          else s.items.unshift(x)
          consume(x)
          const verb = prev
            ? x.status !== prev.status && x.status
              ? 'cambió a ' + x.status
              : x.cancelled && !prev.cancelled
                ? 'canceló'
                : x.archived && !prev.archived
                  ? 'archivó'
                  : x.done && !prev.done
                    ? 'completó'
                    : 'editó'
            : isMove(x)
              ? 'registró ' + types[x.kind].toLowerCase() + ' ·'
              : 'creó'
          log(verb + (x.reason && x.reason !== prev?.reason ? ' (' + x.reason + ')' : ''), x)
        }
        if (allocated) check(balances(live(s)).free >= 0, 'Distribuye como máximo el ahorro disponible.')
        break
      }
      case 'trash':
      case 'restore': {
        const x = row(req.id),
          undo = action === 'restore'
        check(x && x.kind !== 'project' && !!x.deleted === undo, 'El registro ya cambió.')
        if (undo) check(now - x.deleted! < retention, 'El plazo para restaurar terminó.')
        const batch = s.items.filter((i) =>
          undo
            ? i.groupDelete === x.groupDelete
            : !i.deleted && (path(s.items, i).includes(x) || i.expense === x.id || i.original === x.id),
        )
        for (const v of batch) {
          v.deleted = undo ? 0 : now
          v.groupDelete = undo ? '' : op
          if (undo && v.parent && row(v.parent)?.deleted && !batch.includes(row(v.parent)!)) v.parent = ''
          if (v.kind === 'guest') {
            if (!undo) {
              v.seatsBefore = []
              for (const p of s.items.filter((i) => i.kind === 'plan'))
                for (const seat of seats(p))
                  if (seat.guest === v.id) {
                    v.seatsBefore.push({ plan: p.id, table: seat.table.id, index: seat.index })
                    seat.table.seats[seat.index].guest = ''
                    touch(p)
                  }
            } else
              for (const ref of v.seatsBefore || []) {
                const p = row(ref.plan),
                  seat = p?.objects?.find((t) => t.id === ref.table)?.seats[ref.index]
                if (p && seat && !seat.guest) {
                  seat.guest = v.id
                  touch(p)
                }
              }
          }
          consume(v, !undo)
          touch(v)
          log(undo ? 'restauró' : isMove(v) ? 'revirtió' : 'eliminó', v, !undo)
        }
        break
      }
      default:
        throw new Error('Acción no válida.')
    }
  }
  validate(s)
  s.version++
  return s
}
export function purge(s: Space, now = Date.now()) {
  const expired = s.items.filter((i) => i.deleted && now - i.deleted >= retention)
  s.items = s.items.filter((i) => !expired.includes(i))
  for (const e of s.history)
    if (expired.some((i) => i.id === e.id)) e.title = types[e.kind as Item['kind']] || 'Registro'
  return expired
}
