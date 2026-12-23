import { useState, useRef, useEffect, type FormEvent } from 'react'
import DOMPurify from 'dompurify'
import {
  Plus,
  X,
  Trash2,
  History,
  Edit,
  Pin,
  Link,
  Phone,
  MessageCircle,
  Receipt,
  Calendar,
  Users,
  Map,
  Target,
  ArrowRight,
  PiggyBank,
} from 'lucide-react'
import {
  cents,
  uid,
  blank,
  modules,
  decisions,
  taskStages,
  stageOf,
  setStage,
  assignees,
  statement,
  today,
  balances,
  types,
  estimate,
  funds,
  money,
  dateText,
  stamp,
  path,
  getPlan,
  seats,
  check,
  sum,
  isMove,
  type Item,
  type Part,
} from './domain'
import { message, pref } from './client'
import { Attachment, Field, Head, Progress, Row, Seg, Select, Status, Toggle, Uploads, useApp } from './ui'

const html = (text?: string) =>
  DOMPurify.sanitize(text || '', {
    ALLOWED_TAGS: [
      'p',
      'br',
      'b',
      'strong',
      'em',
      'i',
      'u',
      'ul',
      'li',
      'ol',
      'h2',
      'h3',
      'div',
      'font',
      'a',
      's',
      'strike',
      'span',
    ],
    ALLOWED_ATTR: ['color', 'href'],
  })
function Rich({ value, change }: { value?: string; change: (s: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current!.innerHTML = html(value)
  }, [])
  function cmd(c: string, v?: string) {
    ref.current?.focus()
    if (c === 'createLink') {
      v = prompt('Dirección https://') || ''
      if (!/^https?:\/\//i.test(v)) return
    }
    if (c === 'insertText' && v == null) v = '☐ '
    document.execCommand(c, false, v)
    change(html(ref.current!.innerHTML))
  }
  return (
    <div className="rich">
      <div className="toolbar">
        {[
          ['B', 'bold'],
          ['I', 'italic'],
          ['H', 'formatBlock', 'h2'],
          ['• Lista', 'insertUnorderedList'],
          ['☐', 'insertText'],
          ['Enlace', 'createLink'],
        ].map(([t, c, v]) => (
          <button key={c} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd(c, v)}>
            {t}
          </button>
        ))}
        <input aria-label="Color del texto" type="color" onChange={(e) => cmd('foreColor', e.target.value)} />
      </div>
      <div
        ref={ref}
        role="textbox"
        aria-label="Contenido"
        contentEditable
        suppressContentEditableWarning
        onInput={(e) => change(html(e.currentTarget.innerHTML))}
        onPaste={(e) => {
          e.preventDefault()
          cmd('insertText', e.clipboardData.getData('text/plain'))
        }}
      />
    </div>
  )
}
const decimal = (n?: number | null) => (n == null ? '' : String(n / 100))
export function Editor({ item }: { item: Item }) {
  const { rows, save, busy, project, error, refresh, create } = useApp()
  const [x, set] = useState(() => structuredClone(item)),
    k = x.kind
  const [amount, amountSet] = useState(decimal(x.amount)),
    [paid, pay] = useState(''),
    [unit, unitSet] = useState(decimal(x.unit)),
    [pending, setPending] = useState(false),
    [issue, warn] = useState(''),
    [extra, companions] = useState<string[]>([])
  const linkedGoal =
    k === 'saving' && !item.rev ? rows.find((g) => g.kind === 'goal' && g.id === item.goal) : undefined
  const [fromBalance, selectSource] = useState(false)
  const [locating, showLocation] = useState(false)
  const [partial, setPartial] = useState(false)
  const [reserved, setReserved] = useState(decimal(x.allocated))
  const [newGoal, nameGoal] = useState('')
  const [newVendor, nameVendor] = useState('')
  const [newTarget, setTarget] = useState('')
  const [goalId] = useState(uid)
  const [vendorId] = useState(uid)
  const [dues, schedule] = useState((x.dues || []).map((d) => ({ ...d, value: decimal(d.amount) })))
  const immediate = k === 'expense' && x.status === 'paid',
    payment = k === 'payment' || immediate,
    split = payment || k === 'refund',
    movement = isMove(x) || immediate
  const b = balances(rows)
  const availableAt = (fund: string) =>
    [...b.buckets]
      .filter(([key, value]) => key.startsWith(fund + ' · ') && value > 0)
      .map(([key]) => key.slice(fund.length + 3))
  function locationFor(fund: string) {
    const locations = availableAt(fund)
    return locations.length === 1 ? locations[0] : 'Sin especificar'
  }
  const commonFund = pref('fund') || 'Rafa'
  const [parts, divide] = useState(() =>
    (x.parts?.length ? x.parts : [{ fund: commonFund, location: locationFor(commonFund), amount: 0 }]).map(
      (p) => ({ ...p, value: decimal(Math.abs(p.amount)) }),
    ),
  )
  const [destination, dest] = useState(
    x.parts?.[1] || {
      fund: commonFund === 'Conjunto' ? 'Rafa' : 'Conjunto',
      location: 'Sin especificar',
      amount: 0,
    },
  )
  const [op] = useState(uid),
    [paymentId] = useState(uid)
  const list = rows.filter((i) => i.project === x.project)
  const vendors = list.filter((i) => i.kind === 'vendor'),
    goals = rows.filter((i) => i.kind === 'goal')
  const patch = (v: Partial<Item>) => set((p) => ({ ...p, ...v }))
  const field = (key: keyof Item, label: string, type = 'text', hint?: string) => (
    <Field
      label={label}
      type={type}
      hint={hint}
      value={String(x[key] ?? '')}
      set={(v) => patch({ [key]: v })}
    />
  )
  const numberField = (key: keyof Item, label: string) => (
    <Field
      label={label}
      min={0}
      type="number"
      value={Number(x[key] || 0)}
      set={(v) => patch({ [key]: Number(v) })}
    />
  )
  const choose = (
    key: keyof Item,
    label: string,
    values: ({ id: string; title: string } | string)[],
    none?: string,
  ) => (
    <Select
      label={label}
      values={values}
      value={String(x[key] || '')}
      set={(v) => patch({ [key]: v })}
      none={none}
    />
  )
  const toggle = (key: keyof Item, label: string) => (
    <Toggle label={label} value={!!x[key]} set={(v) => patch({ [key]: v })} />
  )
  const moneyField = (
    <Field
      type="money"
      label={
        k === 'goal'
          ? 'Objetivo (MXN)'
          : k === 'expense'
            ? 'Importe total (MXN)'
            : k === 'project'
              ? 'Presupuesto (MXN)'
              : k === 'rate'
                ? 'Costo fijo (MXN)'
                : 'Importe (MXN)'
      }
      value={amount}
      set={amountSet}
    />
  )
  const vendor = (
    <>
      <Select
        label="Proveedor"
        value={x.vendor}
        set={(v) => patch({ vendor: v })}
        values={[...vendors, { id: vendorId, title: '+ Nuevo proveedor' }]}
        none="Sin proveedor"
      />
      {x.vendor === vendorId && <Field label="Nombre del proveedor" value={newVendor} set={nameVendor} />}
    </>
  )
  const dates = (
    <div className="grid2">
      {field('date', 'Fecha', 'date')}
      {field('hour', 'Hora', 'time')}
    </div>
  )
  const goal = (
    <>
      <Select
        label="Meta"
        value={x.goal}
        set={(v) => patch({ goal: v })}
        values={[
          ...goals.map((g) => ({ id: g.id, title: g.title + ' · ' + money(g.allocated || 0) })),
          { id: goalId, title: '+ Nueva meta' },
        ]}
        none="Sin meta"
      />
      {x.goal === goalId && (
        <>
          <Field label="Nombre de la meta" value={newGoal} set={nameGoal} />
          <Field type="money" label="Objetivo (MXN)" value={newTarget} set={setTarget} />
        </>
      )}
    </>
  )
  const linkedTask = choose(
    'related',
    'Vincular a',
    list
      .filter((i) => i.id !== x.id && !['project', 'shortcut', 'vendor'].includes(i.kind))
      .map((i) => ({ ...i, title: types[i.kind] + ' · ' + i.title })),
    'Sin vínculo',
  )
  const paymentOptions = list.filter(
    (i) => i.kind === 'expense' && !i.cancelled && (i.draft || (statement(rows, i).remaining ?? 1) > 0),
  )
  const contract = list.find((i) => i.id === x.expense)
  const goalAvailable = b.free + (item.allocated || 0)
  const desired = Math.round((Number(reserved.replace(/[$,\s]/g, '')) || 0) * 100)
  const previewAvailable = goalAvailable - desired
  const people = choose('person', 'Asignar a', assignees)
  const guestLists = rows.find((p) => p.id === x.project)?.guestLists || []
  const notes = (
    <label>
      Notas
      <textarea
        value={x.notes || ''}
        onChange={(e) => patch({ notes: e.target.value })}
        placeholder="Agregar una nota"
      />
    </label>
  )
  const attachments = <Uploads files={x.files} change={(files) => patch({ files })} pending={setPending} />
  const folders = list
    .filter((i) => i.kind === 'folder' && !path(rows, i).some((p) => p.id === x.id))
    .map((i) => ({
      ...i,
      title: path(rows, i)
        .map((p) => p.title)
        .join(' / '),
    }))
  const numberOf = (v: string) => Number(v.replace(/[$,\s]/g, '')) || 0
  const base = numberOf(immediate ? paid : amount)
  const left = Math.round(base * 100) - sum(parts, (p) => Math.round(numberOf(p.value) * 100))
  const incomplete =
    movement &&
    (!base || (split && parts.length > 1 && (left !== 0 || parts.some((p) => !numberOf(p.value)))))
  const projected =
    b.total -
    (x.rev ? sum(item.draft || item.prior ? [] : item.parts || [], (p) => p.amount) : 0) +
    (k === 'transfer' || x.prior ? 0 : Math.round(base * 100) * (payment ? -1 : 1))
  function part(index: number, v: Partial<Part & { value: string }>) {
    divide((prev) => prev.map((p, i) => (i === index ? { ...p, ...v } : p)))
  }
  function source(p: Part, i: number, isDest = false) {
    const setPart = (v: Partial<Part>) => (isDest ? dest({ ...p, ...v }) : part(i, v))
    const place = p.location || 'Sin especificar'
    const current = b.buckets.get(p.fund + ' · ' + place) || 0
    const splitPart = split && parts.length > 1
    const editableLocation =
      locating ||
      splitPart ||
      k === 'transfer' ||
      !!item.parts?.length ||
      availableAt(p.fund).some((l) => l !== 'Sin especificar')
    const locationInput = (
      <label className="grow">
        Ubicación
        <input
          list="places"
          placeholder="Sin especificar"
          value={place === 'Sin especificar' ? '' : place}
          onChange={(e) => setPart({ location: e.target.value || 'Sin especificar' })}
        />
      </label>
    )
    return (
      <div key={i} className="source">
        <div className="line">
          <strong>
            {isDest ? 'Hacia' : k === 'transfer' ? 'Desde' : payment ? 'Pagar desde' : 'Guardar en'}
          </strong>
          {!isDest && <small>Saldo {money(current)}</small>}
          {i > 0 && !isDest && (
            <button
              type="button"
              className="round"
              aria-label="Quitar fondo"
              onClick={() => divide(parts.filter((_, j) => j !== i))}
            >
              <X />
            </button>
          )}
        </div>
        <Seg
          values={funds}
          value={p.fund}
          set={(fund) => {
            setPart({ fund, location: locationFor(fund) })
            if (!i && !isDest && x.person === p.fund) patch({ person: fund })
          }}
        />
        {editableLocation ? (
          <div className="line">
            {locationInput}
            {splitPart && (
              <Field
                label="Parte (MXN)"
                type="money"
                value={parts[i].value}
                set={(value) => part(i, { value })}
              />
            )}
          </div>
        ) : null}
        {(!editableLocation || (split && !i)) && (
          <div className="line wrap split-funds">
            {!editableLocation && (
              <button type="button" className="link" onClick={() => showLocation(true)}>
                Indicar ubicación
              </button>
            )}
            {split && !i && (
              <button
                type="button"
                className="link"
                onClick={() =>
                  divide([
                    ...parts,
                    { fund: 'Conjunto', location: locationFor('Conjunto'), amount: 0, value: '' },
                  ])
                }
              >
                <Plus size={16} />
                Dividir entre fondos
              </button>
            )}
          </div>
        )}
      </div>
    )
  }
  async function submit(e: FormEvent, forceDraft = false, copy = false) {
    e.preventDefault()
    warn('')
    try {
      const value = immediate && !partial ? cents(paid) : cents(amount),
        amountPaid = immediate ? cents(paid) : value
      if (fromBalance && linkedGoal) {
        check(value && value > 0, 'Escribe cuánto quieres apartar.')
        check(value <= b.free, 'Puedes apartar hasta ' + money(Math.max(b.free, 0)) + '.')
        await save([{ ...linkedGoal, allocated: (linkedGoal.allocated || 0) + value }], true, op)
        return
      }
      const data = { ...x, amount: value }
      if (copy) {
        data.id = uid()
        data.rev = 0
        data.title += ' · copia'
      }
      if (k === 'project') {
        check(x.title.trim(), 'Dale un nombre al proyecto.')
        data.project = data.id
      }
      if (k === 'note') data.body = html(x.body)
      if (k === 'rate') data.unit = cents(unit) || 0
      if (k === 'expense') {
        data.dues = dues.map(({ value, ...d }) => ({ ...d, amount: cents(value) || 0 }))
        data.draft = !!x.draft || forceDraft
        data.status = ''
      }
      if (k === 'goal') {
        check(x.title.trim(), 'Escribe un nombre para la meta.')
        data.allocated = cents(reserved) || 0
        check(
          data.allocated === (item.allocated || 0) || data.allocated <= goalAvailable,
          'Puedes apartar hasta ' + money(Math.max(0, goalAvailable)) + '.',
        )
      }
      const items: Item[] = [data]
      if (x.vendor === vendorId) {
        check(newVendor.trim(), 'Escribe el nombre del proveedor.')
        items.unshift(blank('vendor', x.project, { id: vendorId, title: newVendor.trim() }))
      }
      if (x.goal === goalId) {
        check(newGoal.trim(), 'Escribe el nombre de la meta.')
        items.unshift(
          blank('goal', x.project, {
            id: goalId,
            title: newGoal.trim(),
            amount: cents(newTarget),
            allocated: 0,
          }),
        )
      }
      if (movement) {
        const target = immediate
          ? blank('payment', x.project, {
              id: paymentId,
              title: x.title || 'Pago',
              date: x.date,
              expense: x.id,
              goal: x.goal,
              person: x.person,
              method: x.method,
              files: x.files,
              prior: x.prior,
            })
          : data
        if (!target.title.trim() && !payment) {
          target.title =
            k === 'transfer' ? parts[0].fund + ' → ' + destination.fund : types[k] + ' · ' + parts[0].fund
        }
        target.amount = amountPaid
        target.date ||= today(project.zone)
        target.parts = parts.slice(0, split ? parts.length : 1).map((p) => ({
          fund: p.fund,
          location: p.location.trim() || 'Sin especificar',
          amount:
            (payment || k === 'transfer' ? -1 : 1) *
            ((parts.length > 1 && split ? cents(p.value) : amountPaid) || 0),
        }))
        if (k === 'transfer') target.parts.push({ ...destination, amount: amountPaid || 0 })
        target.draft =
          forceDraft ||
          !amountPaid ||
          target.parts.some((p) => !p.amount) ||
          (split && sum(target.parts, (p) => Math.abs(p.amount)) !== amountPaid)
        if (k === 'saving' && x.goal && !target.draft) {
          const targetGoal = items.find((i) => i.id === x.goal) || goals.find((i) => i.id === x.goal)
          check(targetGoal, 'Elige una meta disponible.')
          const allocated = (targetGoal.allocated || 0) + (amountPaid || 0)
          if (targetGoal.id === goalId) targetGoal.allocated = allocated
          else items.push({ ...targetGoal, allocated })
        }
        if (immediate) {
          data.draft = target.draft
          data.files = target.draft ? x.files : []
          data.prior = false
          if (!data.draft || amountPaid) items.push(target)
        }
      }
      if (k === 'file' && x.files?.length === 1 && !x.title) data.title = x.files[0].name
      if (k === 'guest')
        for (const name of extra)
          items.push(
            blank('guest', x.project, {
              title: name,
              related: x.id,
              person: x.person,
              group: x.group,
              guestList: x.guestList,
              status: 'Por confirmar',
            }),
          )
      if (k === 'file' && !x.files?.length) throw Error('Selecciona una foto o archivo.')
      if ((await save(items, true, op)) && movement) pref('fund', parts[0].fund)
    } catch (err) {
      warn(message(err))
    }
  }
  return (
    <form className={'stack editor' + (k === 'expense' ? ' expense-editor' : '')} onSubmit={submit}>
      {linkedGoal && (
        <>
          <strong>{linkedGoal.title}</strong>
          <Seg
            values={['Nuevo ahorro', 'Del saldo']}
            value={fromBalance ? 'Del saldo' : 'Nuevo ahorro'}
            set={(v) => selectSource(v === 'Del saldo')}
          />
          <small>
            {fromBalance
              ? 'Disponibles para apartar · ' + money(Math.max(0, b.free))
              : 'Suma dinero nuevo al ahorro y a esta meta.'}
          </small>
        </>
      )}
      {fromBalance && linkedGoal ? (
        <>
          {moneyField}
          <div className="line effect">
            <small>En la meta</small>
            <strong>
              {money(linkedGoal.allocated || 0)}
              <ArrowRight size={15} />
              {money((linkedGoal.allocated || 0) + Math.round(base * 100))}
            </strong>
          </div>
          <small>El ahorro total se mantiene en {money(b.total)}.</small>
        </>
      ) : (
        <>
          {k !== 'project' &&
            !x.expense &&
            !x.rev &&
            !linkedGoal &&
            rows.filter((i) => i.kind === 'project').length > 1 && (
              <div className="context-bar">
                <small>Se guardará en</small>
                <select
                  aria-label="Proyecto"
                  value={x.project}
                  onChange={(e) =>
                    patch({ project: e.target.value, parent: '', vendor: '', related: '', guestList: '' })
                  }
                >
                  {rows
                    .filter((i) => i.kind === 'project')
                    .map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.title}
                      </option>
                    ))}
                </select>
              </div>
            )}
          {k === 'expense' && !x.rev && (
            <>
              <Seg
                values={['Pendiente', 'Ya pagué', 'Borrador']}
                value={x.draft ? 'Borrador' : immediate ? 'Ya pagué' : 'Pendiente'}
                set={(v) => {
                  if (v === 'Ya pagué' && !paid) {
                    pay(amount)
                    if (dues.length) setPartial(true)
                  }
                  if (v === 'Pendiente' && !amount) amountSet(paid)
                  patch({ draft: v === 'Borrador', status: v === 'Ya pagué' ? 'paid' : '' })
                }}
              />
              {immediate && paymentOptions.length > 0 && !item.goal && !item.vendor && (
                <div className="pay-existing">
                  <Select
                    label="¿Qué pagaste?"
                    none="Un gasto nuevo"
                    values={paymentOptions}
                    set={(id) => {
                      const exp = paymentOptions.find((i) => i.id === id)
                      if (!exp) return
                      const stat = statement(rows, exp)
                      create('payment', {
                        expense: id,
                        project: exp.project,
                        title: exp.title,
                        goal: exp.goal,
                        due: stat.pending[0]?.id,
                        amount: stat.pending[0]?.amount || stat.remaining || null,
                      })
                    }}
                  />
                </div>
              )}
            </>
          )}
          {k === 'payment' && contract && (
            <div className="line">
              <strong>{contract.title}</strong>
              <small>Pendiente · {money(statement(rows, contract).remaining)}</small>
            </div>
          )}
          {immediate && <Field label="Importe pagado (MXN)" type="money" value={paid} set={pay} />}
          {isMove(x) && moneyField}
          {k === 'expense' && x.draft && attachments}
          {!['saving', 'opening', 'transfer', 'refund', 'payment', 'file'].includes(k) &&
            field(
              'title',
              k === 'expense' ? 'Concepto' : k === 'guest' || k === 'vendor' ? 'Nombre' : 'Título',
              'text',
              k === 'guest' ? 'Nombre opcional' : k === 'expense' ? 'Ticket sin nombre' : types[k],
            )}
          {k === 'project' && (
            <>
              {field('date', 'Fecha del evento', 'date')}
              {moneyField}
              <details className="fold" open={!x.rev || undefined}>
                <summary>Secciones del proyecto</summary>
                <div className="grid2">
                  {modules.map((m) => (
                    <Toggle
                      key={m}
                      label={m}
                      value={x.modules?.includes(m)}
                      set={(v) =>
                        patch({ modules: v ? [...(x.modules || []), m] : x.modules?.filter((n) => n !== m) })
                      }
                    />
                  ))}
                </div>
              </details>
              <details className="fold">
                <summary>Más ajustes</summary>
                {field('zone', 'Zona horaria')}
                {x.rev > 0 && (
                  <>
                    {toggle('archived', 'Archivar proyecto')}
                    {x.archived && (
                      <small>Los pendientes se conservarán en Finanzas y Agenda globales.</small>
                    )}
                  </>
                )}
              </details>
            </>
          )}
          {k === 'expense' && x.draft && !!x.rev && (
            <button type="button" className="btn" onClick={() => patch({ draft: false })}>
              Completar como gasto pendiente
            </button>
          )}
          {k === 'expense' && !x.draft && (
            <>
              {immediate && (
                <Toggle
                  label="Es un anticipo"
                  value={partial}
                  set={(value) => {
                    if (!value && dues.length) {
                      if (
                        !confirm('Al marcar el pago como completo se quitarán los vencimientos. ¿Continuar?')
                      )
                        return
                      schedule([])
                    }
                    setPartial(value)
                  }}
                />
              )}
              {(!immediate || partial) && moneyField}
              {immediate && partial && <small>Deja el total vacío si falta confirmarlo.</small>}
            </>
          )}
          {movement && (
            <>
              <datalist id="places">
                {Array.from(new Set(['Banco', 'Efectivo', 'Inversión', ...b.locations.keys()])).map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </datalist>
              {parts.slice(0, split ? parts.length : 1).map((p, i) => source(p, i))}
              {k === 'transfer' && source(destination, 1, true)}
              {split && parts.length > 1 && (
                <small>
                  {left < 0 ? 'Excedente ' : 'Falta distribuir '}
                  {money(Math.abs(left))}
                </small>
              )}
              {k === 'payment' && !!contract?.dues?.length && (
                <Select
                  label="Aplicar a"
                  none="Sin vencimiento"
                  values={contract.dues}
                  value={x.due}
                  set={(due) => patch({ due })}
                />
              )}
            </>
          )}
          {k === 'expense' && !x.draft && (!immediate || partial || dues.length > 0) && (
            <div className="due-editor">
              {dues.map((d, i) => {
                const edit = (v: Partial<typeof d>) =>
                  schedule(dues.map((a, j) => (i === j ? { ...a, ...v } : a)))
                return (
                  <div className="box stack" key={d.id}>
                    <div className="line">
                      <input
                        aria-label="Concepto de vencimiento"
                        value={d.title}
                        onChange={(e) => edit({ title: e.target.value })}
                      />
                      <button
                        type="button"
                        className="round"
                        onClick={() => schedule(dues.filter((a) => a.id !== d.id))}
                      >
                        <X />
                      </button>
                    </div>
                    <div className="grid2">
                      <Field label="Fecha" type="date" value={d.date} set={(date) => edit({ date })} />
                      <Field label="Importe" type="money" value={d.value} set={(value) => edit({ value })} />
                    </div>
                  </div>
                )
              })}
              <button
                type="button"
                className="link"
                onClick={() =>
                  schedule([
                    ...dues,
                    {
                      id: uid(),
                      date: '',
                      title: 'Abono ' + (dues.length + 1),
                      value: decimal(
                        Math.max(
                          0,
                          Math.round(numberOf(amount) * 100) -
                            (immediate ? Math.round(base * 100) : statement(rows, item).paid) -
                            sum(dues, (d) => Math.round(numberOf(d.value) * 100)),
                        ) || null,
                      ),
                      amount: 0,
                    },
                  ])
                }
              >
                <Plus />
                {dues.length ? 'Otro vencimiento' : 'Programar vencimiento'}
              </button>
            </div>
          )}
          {((k === 'expense' && !x.draft) || k === 'payment' || (k === 'saving' && !linkedGoal)) && (
            <details className="fold" open={!!x.goal || !!x.vendor || undefined}>
              <summary>
                <Link size={17} />
                {k === 'expense'
                  ? 'Meta y proveedor'
                  : k === 'saving'
                    ? 'Destinar a una meta'
                    : 'Vincular a una meta'}
              </summary>
              <div className="stack">
                {goal}
                {k === 'expense' && vendor}
              </div>
            </details>
          )}
          {k === 'goal' && (
            <>
              {moneyField}
              <div className="reserve">
                <Field
                  type="money"
                  label="Apartar del ahorro (MXN)"
                  hint="$0.00"
                  value={reserved}
                  set={setReserved}
                />
                <small className={previewAvailable < 0 ? 'danger' : ''}>
                  {previewAvailable < 0
                    ? 'Faltan ' + money(-previewAvailable) + ' disponibles'
                    : money(previewAvailable) + ' quedarán libres'}
                </small>
              </div>
              {field('date', 'Fecha objetivo (opcional)', 'date')}
            </>
          )}
          {(movement || k === 'expense' || k === 'goal') && (
            <details className="fold" open={x.cancelled || undefined}>
              <summary>
                {k === 'goal'
                  ? 'Notas'
                  : k === 'expense' && x.draft
                    ? 'Notas y categoría'
                    : 'Más detalles' + (k === 'expense' || split ? ' y comprobantes' : '')}
              </summary>
              <div className="stack">
                {k === 'expense' && (
                  <>
                    {field('category', 'Categoría')}
                    {field('label', 'Etiqueta')}
                    {x.rev > 0 && toggle('cancelled', 'Cancelar contrato y liberar vencimientos')}
                    {x.cancelled && (
                      <>
                        <small>
                          Cambia el importe total al costo final retenido. Registra el reembolso cuando lo
                          recibas.
                        </small>
                        <Field
                          label="Devolución esperada (MXN)"
                          value={decimal(x.expected)}
                          type="number"
                          step={0.01}
                          min={0}
                          set={(v) => patch({ expected: Math.round(Number(v) * 100) })}
                        />
                      </>
                    )}
                  </>
                )}
                {movement && (
                  <>
                    {!immediate && field('title', 'Concepto')}
                    <div className="grid2">
                      {choose('person', payment ? 'Pagó' : 'Responsable', [...funds, 'Ambos'])}
                      {field('date', 'Fecha', 'date')}
                    </div>
                    {split && field('method', 'Método')}
                    {payment && toggle('prior', 'Ya incluido en el saldo inicial')}
                  </>
                )}
                {notes}
                {k !== 'goal' && !(k === 'expense' && x.draft) && attachments}
              </div>
            </details>
          )}
          {movement && (
            <div className="line effect">
              {incomplete ? (
                <small>
                  {base
                    ? 'Reparte el importe completo entre los fondos.'
                    : 'Sin importe se guarda como borrador.'}
                </small>
              ) : (
                <>
                  <small>{x.prior ? 'Pago ya incluido' : 'Ahorro total'}</small>
                  <strong>
                    {money(b.total)}
                    {projected !== b.total && (
                      <>
                        <ArrowRight size={15} />
                        {money(projected)}
                      </>
                    )}
                  </strong>
                </>
              )}
            </div>
          )}
          {['folder', 'note', 'idea', 'file', 'shortcut'].includes(k) && (
            <>
              {k === 'file' && field('title', 'Título opcional')}
              {!!folders.length && choose('parent', 'Carpeta', folders, 'Raíz del proyecto')}
              {k === 'shortcut' && choose('link', 'Destino', project.modules || [], 'Seleccionar módulo')}
              {k === 'note' && (
                <>
                  <Rich value={x.body} change={(body) => patch({ body })} />
                  {x.checks?.map((c, i) => (
                    <div key={i} className="line">
                      <input
                        aria-label="Pendiente"
                        value={c.text}
                        onChange={(e) =>
                          patch({
                            checks: x.checks?.map((old, j) =>
                              j === i ? { ...old, text: e.target.value } : old,
                            ),
                          })
                        }
                      />
                      <button
                        type="button"
                        className="round"
                        onClick={() => patch({ checks: x.checks?.filter((_, j) => i !== j) })}
                      >
                        <X />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="btn"
                    onClick={() => patch({ checks: [...(x.checks || []), { text: '', done: false }] })}
                  >
                    <Plus />
                    Agregar casilla
                  </button>
                </>
              )}
              {k === 'idea' && (
                <>
                  {choose('status', 'Estado', decisions)}
                  {field('reason', 'Motivo del cambio')}
                  {vendor}
                </>
              )}
              <details className="fold">
                <summary>Más opciones</summary>
                <div className="stack">
                  {['idea', 'note'].includes(k) && field('link', 'Enlace', 'url', 'https://')}
                  {['idea', 'note', 'file'].includes(k) && linkedTask}
                  {toggle('pin', 'Fijar al principio')}
                  {numberField('order', 'Orden')}
                </div>
              </details>
            </>
          )}
          {k === 'task' && (
            <>
              {dates}
              <div className="grid2">
                {people}
                <Select
                  label="Estado"
                  value={stageOf(x)}
                  values={taskStages}
                  set={(v) => set(setStage(x, v))}
                />
              </div>
              <details className="fold" open={!!x.related || !!x.vendor || undefined}>
                <summary>
                  <Link size={17} />
                  Vincular con otro registro
                </summary>
                <div className="stack">
                  {linkedTask}
                  {vendor}
                </div>
              </details>
            </>
          )}
          {k === 'event' && (
            <>
              <div className="grid2">
                {field('hour', 'Inicio', 'time')}
                {field('end', 'Fin', 'time')}
              </div>
              {field('person', 'Responsable')}
              {field('place', 'Lugar')}
            </>
          )}
          {k === 'guest' && (
            <>
              {!!guestLists.length && choose('guestList', 'Lista', guestLists, 'Sin lista')}
              <div className="grid2">
                {field('group', 'Grupo')}
                {choose('person', 'De parte de', ['Rafa', 'Deyi', 'Ambos'], 'Sin especificar')}
              </div>
              {choose('status', 'Asistencia', ['Por confirmar', 'Confirmado', 'No asistirá'])}

              {extra.map((v, i) => (
                <Field
                  key={i}
                  label={'Acompañante ' + (i + 1)}
                  value={v}
                  set={(name) => companions(extra.map((a, j) => (i === j ? name : a)))}
                />
              ))}
              <button type="button" className="btn" onClick={() => companions([...extra, ''])}>
                <Plus />
                Agregar acompañante
              </button>
            </>
          )}
          {k === 'vendor' && (
            <>
              {field('category', 'Categoría')}
              {field('contact', 'Contacto')}
              {field('phone', 'Teléfono y WhatsApp', 'tel')}
            </>
          )}
          {k === 'rate' && (
            <>
              {moneyField}
              <Field type="money" label="Tarifa por persona" value={unit} set={unitSet} />
              {numberField('minimum', 'Mínimo de personas')}
              {choose('status', 'Base de cálculo', ['Confirmados', 'Previstos'])}
              {choose(
                'expense',
                'Contrato',
                list.filter((i) => i.kind === 'expense'),
                'Sin contrato',
              )}
            </>
          )}
          {['guest', 'vendor', 'task', 'event'].includes(k) && (
            <details className="fold">
              <summary>Más detalles y archivos</summary>
              <div className="stack">
                {k === 'guest' && (
                  <>
                    {toggle('invited', 'Invitación entregada')}
                    {toggle('minor', 'Menor de edad')}
                    {field('diet', 'Restricciones alimentarias')}
                    {toggle('excluded', 'Sin impacto financiero')}
                  </>
                )}
                {k === 'vendor' && (
                  <>
                    {field('link', 'Sitio web', 'url')}
                    {field('status', 'Estado')}
                  </>
                )}
                {k === 'event' && (
                  <>
                    {vendor}
                    {numberField('order', 'Orden personalizado')}
                  </>
                )}
                {notes}
                {attachments}
              </div>
            </details>
          )}
          {(k === 'file' || k === 'idea') && (
            <>
              {attachments}
              {notes}
            </>
          )}
          {k === 'note' && attachments}
          {k === 'rate' && notes}
        </>
      )}
      {issue && (
        <div role="alert" className="error">
          {issue}
        </div>
      )}
      {error && (
        <>
          <div className="error" role="alert">
            Sin guardar · {error}
          </div>
          {['note', 'idea'].includes(k) && (
            <>
              <button className="btn" type="button" onClick={refresh}>
                Consultar revisión guardada
              </button>
              <div
                className="prose"
                dangerouslySetInnerHTML={{ __html: html(rows.find((i) => i.id === x.id)?.body) }}
              />
              <button type="button" className="btn" onClick={(e) => submit(e, true, true)}>
                Guardar copia
              </button>
            </>
          )}
        </>
      )}
      <div className="actions">
        {movement && !fromBalance && !immediate && !x.rev && !incomplete && (
          <button type="button" className="btn" disabled={busy || pending} onClick={(e) => submit(e, true)}>
            Borrador
          </button>
        )}
        <button className="primary grow" disabled={busy || pending}>
          {busy
            ? 'Guardando…'
            : pending
              ? 'Subiendo…'
              : fromBalance
                ? 'Apartar'
                : incomplete
                  ? 'Guardar borrador'
                  : immediate
                    ? 'Registrar pago'
                    : k === 'transfer'
                      ? 'Transferir'
                      : x.draft && !movement
                        ? 'Guardar borrador'
                        : x.rev
                          ? 'Guardar cambios'
                          : 'Guardar ' + types[k].toLowerCase()}
        </button>
      </div>
    </form>
  )
}

function GoalInfo({ goal }: { goal: Item }) {
  const { rows, create } = useApp()
  const now = today(rows.find((i) => i.id === goal.project)?.zone)
  const n = goal.allocated || 0
  const target = goal.amount
  const payments = rows.filter((i) => i.goal === goal.id && i.kind === 'payment' && !i.draft)
  const paid = sum(payments, (i) => i.amount || 0)
  const missing = Math.max(0, (target || 0) - n)
  const [months, setMonths] = useState('1')
  return (
    <>
      <section className="goal-data">
        <small>Ahorro destinado</small>
        <b className="amount">{money(n)}</b>
        {target != null && (
          <>
            <Progress n={n} total={target} />
            <div className="line">
              <small>Objetivo {money(target)}</small>
              <small>{missing ? 'Faltan ' + money(missing) : 'Meta alcanzada'}</small>
            </div>
          </>
        )}
        {!!paid && <small>Pagos acumulados · {money(paid)}</small>}
      </section>
      <div className="line">
        <button
          className="primary grow"
          onClick={() => create('saving', { project: goal.project, goal: goal.id })}
        >
          <PiggyBank />
          Aportar
        </button>
        <button
          className="btn grow"
          onClick={() => create('expense', { project: goal.project, goal: goal.id })}
        >
          <Plus />
          Gasto
        </button>
      </div>
      {target != null && missing > 0 && (
        <details className="fold">
          <summary>
            <Target size={17} />
            Calcular ahorro mensual
          </summary>
          <div className="stack">
            {!goal.date || goal.date >= now ? (
              <>
                <Field label="Meses de aportación" value={months} set={setMonths} type="number" min={1} />
                {Number.isInteger(+months) && +months > 0 && (
                  <b>{money(Math.ceil(missing / +months))} al mes</b>
                )}
              </>
            ) : (
              <b>Faltan {money(missing)}</b>
            )}
            {!!paid && <small>Para cubrir el gasto faltan {money(Math.max(0, missing - paid))}</small>}
          </div>
        </details>
      )}
    </>
  )
}

export function Detail({ item: x, limited = false }: { item: Item; limited?: boolean }) {
  const { s, rows, run, save, show, open, create, busy, nav } = useApp()
  const k = x.kind,
    [text, comment] = useState(''),
    [reason, why] = useState('')
  const vendor = rows.find((i) => i.id === x.vendor),
    parent = rows.find((i) => i.id === x.related),
    contract = rows.find((i) => i.id === x.expense)
  const stat = statement(rows, x),
    goal = rows.find((i) => i.id === x.goal),
    linked = rows.filter(
      (i) =>
        i.vendor === x.id ||
        i.related === x.id ||
        (i.goal === x.id &&
          !(i.kind === 'payment' && rows.some((e) => e.id === i.expense && e.goal === x.id))),
    ),
    connections = Array.from(
      new Set([vendor, parent, contract, goal, ...linked].filter((i): i is Item => !!i && i.id !== x.id)),
    ),
    expenses = linked.filter((i) => i.kind === 'expense')
  const project = rows.find((i) => i.id === x.project),
    spot = project ? seats(getPlan(rows, project)).find((v) => v.guest === x.id) : undefined
  const rate = estimate(x, rows)
  const edit = () => show('Editar', x)
  return (
    <div className="stack detail">
      <div className="line">
        <h2>{x.title}</h2>
        {!limited && (!isMove(x) || x.draft || k === 'payment') && (
          <button className="btn" onClick={edit}>
            <Edit />
            Editar
          </button>
        )}
      </div>
      <div className="line wrap">
        <Status
          value={k === 'expense' ? stat.status : x.draft ? 'Borrador' : k === 'task' ? undefined : x.status}
        />
        <small>
          {x.by} · {stamp(x.time)}
        </small>
        {x.pin && <Pin size={15} />}
      </div>
      {k === 'goal' && <GoalInfo goal={x} />}
      {k === 'expense' && (
        <>
          <div className="trio figures">
            {['Total vigente', 'Pagado neto', 'Pendiente'].map((t, i) => (
              <div className="card pad" key={t}>
                <small>{t}</small>
                <b>{money([x.amount, stat.paid, stat.remaining][i])}</b>
              </div>
            ))}
          </div>
          <Progress n={stat.paid} total={x.amount} />
          {x.label && <Status value={x.label} />}
          {x.expected != null && <small>Devolución esperada {money(x.expected)}</small>}
          {!!stat.recover && <div className="notice">Por recuperar {money(stat.recover)}</div>}
          {stat.pending.map((d) => (
            <div className="card" key={d.id}>
              <Row
                icon={Calendar}
                title={d.title + ' · ' + money(d.amount)}
                info={dateText(d.date)}
                onClick={() =>
                  create('payment', {
                    title: d.title,
                    project: x.project,
                    expense: x.id,
                    amount: d.amount,
                    due: d.id,
                    goal: x.goal,
                  })
                }
              />
            </div>
          ))}
          {rows.some((i) => i.expense === x.id && isMove(i)) && <strong>Pagos y comprobantes</strong>}
          {rows
            .filter((i) => i.expense === x.id && isMove(i))
            .map((p) => (
              <div className="card" key={p.id}>
                <Row
                  icon={Receipt}
                  title={p.title + ' · ' + money(p.amount)}
                  info={p.draft ? 'Borrador' : types[p.kind] + ' · ' + dateText(p.date)}
                  onClick={() => open(p)}
                />
              </div>
            ))}
          {(stat.remaining !== 0 || x.draft) && (
            <button
              className="primary"
              onClick={() =>
                create('payment', {
                  expense: x.id,
                  project: x.project,
                  title: x.title,
                  goal: x.goal,
                  due: stat.pending[0]?.id,
                  amount: stat.pending[0]?.amount || stat.remaining || null,
                })
              }
            >
              <Plus />
              Agregar pago
            </button>
          )}
        </>
      )}
      {isMove(x) && (
        <>
          <h2>{money(x.amount)}</h2>
          {x.parts?.map((p, i) => (
            <Row key={i} title={p.fund + ' · ' + p.location} end={money(p.amount)} />
          ))}
          {x.prior && <small>Ya incluido en el saldo inicial</small>}
          {k === 'payment' && !x.draft && (
            <button
              className="btn"
              onClick={() =>
                create('refund', {
                  project: x.project,
                  expense: x.expense,
                  original: x.id,
                  due: x.due,
                  title: 'Reembolso · ' + x.title,
                  amount: x.amount,
                  parts: x.parts?.map((p) => ({ ...p, amount: -p.amount })),
                })
              }
            >
              Registrar reembolso
            </button>
          )}
        </>
      )}
      {k === 'rate' && (
        <>
          <p>
            {rate.people} presentes · {rate.billable} facturables
          </p>
          <h2>{money(rate.cost)}</h2>
          {contract && (
            <>
              <small>Diferencia contra contrato {money(rate.cost - (contract.amount || 0))}</small>
              <button className="btn" onClick={() => save([{ ...contract, amount: rate.cost }])}>
                Actualizar contrato
              </button>
            </>
          )}
        </>
      )}
      {k === 'guest' && (
        <>
          <div className="card">
            <Row
              icon={Users}
              title={
                [project?.guestLists?.find((l) => l.id === x.guestList)?.title, x.group]
                  .filter(Boolean)
                  .join(' · ') || 'Sin grupo'
              }
              info={
                (x.minor ? 'Menor' : 'Adulto') + ' · ' + (x.invited ? 'Invitación entregada' : 'Sin entregar')
              }
            />
            <Row
              icon={Map}
              title={spot ? spot.table.name + ' · silla ' + (spot.index + 1) : 'Sin asiento'}
              info="Plano activo"
              onClick={() => nav('Plano', '', '', x.project)}
            />
          </div>
          {x.diet && <p>Restricciones · {x.diet}</p>}
          {x.excluded && <Status value="Sin impacto financiero" />}
        </>
      )}
      {k === 'vendor' && (
        <>
          <div className="line">
            <strong>{x.contact}</strong>
            {x.phone && (
              <>
                <a className="btn" href={'tel:' + x.phone}>
                  <Phone />
                  Llamar
                </a>
                <a className="btn" href={'https://wa.me/' + x.phone.replace(/\D/g, '')}>
                  WhatsApp
                </a>
              </>
            )}
          </div>
          <div className="notice">
            Pagado {money(sum(expenses, (i) => statement(rows, i).paid))} · Pendiente{' '}
            {money(sum(expenses, (i) => statement(rows, i).remaining || 0))}
          </div>
        </>
      )}
      {x.category && <small>{x.category}</small>}
      {x.date && <small>{dateText(x.date)}</small>}
      {x.person && ['guest', 'payment', 'refund', 'saving', 'event'].includes(k) && (
        <strong>{x.person}</strong>
      )}
      {x.hour && (
        <p>
          {x.hour} {x.end && '– ' + x.end} · {x.place}
        </p>
      )}
      {k === 'task' && !limited && (
        <fieldset className="grid2 inline-fields" disabled={busy}>
          <Select
            label="Estado"
            value={stageOf(x)}
            values={taskStages}
            set={(v) => save([setStage(x, v)], false)}
          />
          <Select
            label="Asignar a"
            value={x.person || 'Sin asignar'}
            values={assignees}
            set={(person) => save([{ ...x, person }], false)}
          />
        </fieldset>
      )}
      {x.body && <div className="prose" dangerouslySetInnerHTML={{ __html: html(x.body) }} />}
      {x.checks?.map((c, i) => (
        <Toggle
          key={i}
          label={c.text}
          value={c.done}
          set={(v) => {
            if (!limited)
              void save(
                [{ ...x, checks: x.checks?.map((old, j) => (j === i ? { ...old, done: v } : old)) }],
                false,
              )
          }}
        />
      ))}
      {x.notes && <p className="prose">{x.notes}</p>}
      {x.link && /^https?:\/\//i.test(x.link) && (
        <a className="btn" href={x.link} target="_blank" rel="noreferrer">
          <Link />
          Abrir enlace
        </a>
      )}
      {x.files?.map((f) => (
        <Attachment key={f.id} file={f} />
      ))}
      {k === 'idea' && !limited && (
        <>
          <Field label="Motivo opcional" value={reason} set={why} />
          <Seg
            values={decisions}
            chips
            value={x.status || 'Idea'}
            set={(v) => save([{ ...x, status: v, reason }], false)}
          />
          {x.reason && <small>{x.reason}</small>}
        </>
      )}
      {!limited && (connections.length > 0 || ['vendor', 'expense'].includes(k)) && (
        <section>
          <Head
            title="Vínculos"
            action={k === 'vendor' ? '+ Gasto' : k === 'expense' ? '+ Tarea' : ''}
            click={() =>
              k === 'vendor'
                ? create('expense', { project: x.project, vendor: x.id })
                : create('task', { project: x.project, related: x.id, vendor: x.vendor })
            }
          />
          <div className="ledger">
            {connections.map((i) => (
              <Row key={i.id} title={i.title} info={types[i.kind]} onClick={() => open(i)} />
            ))}
          </div>
        </section>
      )}
      {(!limited || s.me?.comment) && (
        <>
          <details className="fold">
            <summary>Comentarios {x.comments?.length ? '(' + x.comments.length + ')' : ''}</summary>
            {x.comments?.map((c, i) => (
              <div className="box" key={i}>
                <small>
                  {c.by} · {stamp(c.time)}
                </small>
                <p>{c.text}</p>
              </div>
            ))}
            <form
              className="line"
              onSubmit={async (e) => {
                e.preventDefault()
                if (await run({ action: 'comment', id: x.id, text }, false)) comment('')
              }}
            >
              <input
                placeholder="Escribe un comentario"
                required
                value={text}
                onChange={(e) => comment(e.target.value)}
              />
              <button className="btn" disabled={busy} aria-label="Comentar">
                <MessageCircle />
              </button>
            </form>
          </details>
        </>
      )}
      {!limited && (
        <div className="line">
          <button className="link" onClick={() => show('Historial', x)}>
            <History /> Ver cambios
          </button>
          <button
            className="link danger"
            onClick={() => {
              if (
                confirm(
                  '¿Enviar a la papelera durante 15 días? Los pagos relacionados se revertirán. Se conservará el historial contable mínimo.',
                )
              )
                run({ action: 'trash', id: x.id })
            }}
          >
            <Trash2 />
            Eliminar
          </button>
        </div>
      )}
    </div>
  )
}
