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
} from 'lucide-react'
import {
  cents,
  uid,
  blank,
  modules,
  decisions,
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
  const { rows, save, busy, project, error, refresh } = useApp()
  const [x, set] = useState(() => structuredClone(item)),
    k = x.kind
  const [amount, amountSet] = useState(decimal(x.amount)),
    [paid, pay] = useState(''),
    [unit, unitSet] = useState(decimal(x.unit)),
    [pending, setPending] = useState(false),
    [issue, warn] = useState(''),
    [extra, companions] = useState<string[]>([])
  const [dues, schedule] = useState((x.dues || []).map((d) => ({ ...d, value: decimal(d.amount) })))
  const immediate = k === 'expense' && x.status === 'paid',
    payment = k === 'payment' || immediate,
    split = payment || k === 'refund',
    movement = isMove(x) || immediate
  const [parts, divide] = useState(() =>
    (x.parts?.length
      ? x.parts
      : [{ fund: pref('fund') || 'Rafa', location: 'Sin especificar', amount: 0 }]
    ).map((p) => ({ ...p, value: decimal(Math.abs(p.amount)) })),
  )
  const [destination, dest] = useState(
    x.parts?.[1] || { fund: 'Conjunto', location: 'Sin especificar', amount: 0 },
  )
  const [op] = useState(uid),
    [paymentId] = useState(uid)
  const list = rows.filter((i) => i.project === x.project),
    b = balances(rows)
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
  const choose = (key: keyof Item, label: string, values: (Item | string)[], none?: string) => (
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
  const vendor = choose('vendor', 'Proveedor', vendors, 'Sin proveedor')
  const dates = (
    <div className="grid2">
      {field('date', 'Fecha', 'date')}
      {field('hour', 'Hora', 'time')}
    </div>
  )
  const goal = choose('goal', 'Meta', goals, 'Libres')
  const people = choose('person', 'Asignar a', ['Sin asignar', 'Rafa', 'Deyi', 'Ambos'])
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
  const base = Number((immediate ? paid : amount).replace(/,/g, '')) || 0
  function part(index: number, v: Partial<Part & { value: string }>) {
    divide((prev) => prev.map((p, i) => (i === index ? { ...p, ...v } : p)))
  }
  function source(p: Part, i: number, isDest = false) {
    const setPart = (v: Partial<Part>) => (isDest ? dest({ ...p, ...v }) : part(i, v))
    return (
      <div key={i} className="box stack">
        <div className="line">
          <strong>
            {isDest
              ? 'Hacia'
              : k === 'transfer'
                ? 'Desde'
                : k === 'saving' || k === 'opening' || k === 'refund'
                  ? 'Fondo de destino'
                  : 'Fondo de origen'}
          </strong>
          {i > 0 && !isDest && (
            <button type="button" className="round" onClick={() => divide(parts.filter((_, j) => j !== i))}>
              <X />
            </button>
          )}
        </div>
        <Seg values={funds} value={p.fund} set={(fund) => setPart({ fund })} chips />
        <div className="line">
          <label className="grow">
            Ubicación
            <input
              list="places"
              placeholder="Sin especificar"
              value={p.location === 'Sin especificar' ? '' : p.location}
              onChange={(e) => setPart({ location: e.target.value || 'Sin especificar' })}
            />
          </label>
          {split && parts.length > 1 && (
            <Field
              label="Parte (MXN)"
              type="money"
              value={parts[i].value}
              set={(value) => part(i, { value })}
            />
          )}
        </div>
        <small>Saldo {money(b.buckets.get(p.fund + ' · ' + p.location) || 0)}</small>
      </div>
    )
  }
  async function submit(e: FormEvent, forceDraft = false, copy = false) {
    e.preventDefault()
    warn('')
    try {
      const value = cents(amount),
        amountPaid = immediate ? cents(paid) : value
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
      const items: Item[] = [data]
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
        target.amount = amountPaid
        target.date ||= today(project.zone)
        target.parts = parts
          .slice(0, split ? parts.length : 1)
          .map((p) => ({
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
    <form className="stack" onSubmit={submit}>
      {k !== 'project' && !x.expense && !x.rev && (
        <div className="context-bar">
          <small>Se guardará en</small>
          <select
            aria-label="Proyecto"
            value={x.project}
            onChange={(e) => patch({ project: e.target.value, parent: '', vendor: '', related: '' })}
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
          {field('zone', 'Zona horaria')}
          <strong>Módulos activos</strong>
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
          {x.rev > 0 && (
            <>
              {toggle('archived', 'Archivar proyecto')}
              {x.archived && <small>Los pendientes se conservarán en Finanzas y Agenda globales.</small>}
            </>
          )}
        </>
      )}
      {k === 'expense' && x.draft && !immediate && (
        <button type="button" className="btn" onClick={() => patch({ draft: false })}>
          Completar como gasto pendiente
        </button>
      )}
      {k === 'expense' && !x.draft && (
        <>
          {moneyField}
          {immediate && <small>Puedes dejar el total vacío si aún no lo conoces.</small>}
          <div className="grid2">
            {field('category', 'Categoría')}
            {vendor}
          </div>
          {!immediate && goal}
          <strong>Vencimientos</strong>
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
            className="btn"
            onClick={() =>
              schedule([
                ...dues,
                { id: uid(), date: '', title: 'Abono ' + (dues.length + 1), value: '', amount: 0 },
              ])
            }
          >
            <Plus />
            Agregar vencimiento
          </button>
          {field('label', 'Etiqueta')}
          {x.rev > 0 && toggle('cancelled', 'Cancelar contrato y liberar vencimientos')}
          {x.cancelled && (
            <>
              <small>
                Cambia el importe total al costo final retenido. Registra el reembolso cuando lo recibas.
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
          <datalist id="places">
            {Array.from(new Set(['Banco', 'Efectivo', 'Inversión', ...b.locations.keys()])).map((n) => (
              <option key={n}>{n}</option>
            ))}
          </datalist>
          {parts.slice(0, split ? parts.length : 1).map((p, i) => source(p, i))}
          {k === 'transfer' && source(destination, 1, true)}
          {split && (
            <>
              <button
                type="button"
                className="btn"
                onClick={() =>
                  divide([...parts, { fund: 'Conjunto', location: 'Sin especificar', amount: 0, value: '' }])
                }
              >
                <Plus />
                Agregar fondo
              </button>
              {parts.length > 1 && (
                <small>
                  Falta distribuir {money(Math.round((base - sum(parts, (p) => Number(p.value) || 0)) * 100))}
                </small>
              )}
              {payment && (
                <>
                  {goal}
                  {toggle('prior', 'Ya incluido en el saldo inicial')}
                  {k === 'payment' && (
                    <Select
                      label="Aplicar a"
                      none="Sin vencimiento"
                      values={list.find((i) => i.id === x.expense)?.dues || []}
                      value={x.due}
                      set={(due) => patch({ due })}
                    />
                  )}
                </>
              )}
            </>
          )}
          {!immediate && field('title', 'Concepto')}
          <div className="grid2">
            {choose('person', payment ? 'Pagó' : 'Responsable', [...funds, 'Ambos'])}
            {field('date', 'Fecha', 'date')}
          </div>
          {split && field('method', 'Método')}
          <div className="notice">
            Ahorro total de ambos
            <br />
            <b>
              {money(b.total)} →{' '}
              {money(
                b.total -
                  (x.rev ? sum(item.draft || item.prior ? [] : item.parts || [], (p) => p.amount) : 0) +
                  (k === 'transfer' || x.prior ? 0 : Math.round(base * 100) * (payment ? -1 : 1)),
              )}
            </b>
          </div>
          {(!base || (split && parts.length > 1 && sum(parts, (p) => Number(p.value)) !== base)) && (
            <small>Sin un importe positivo distribuido por completo se guardará como borrador.</small>
          )}
        </>
      )}
      {k === 'goal' && (
        <>
          {moneyField}
          {field('date', 'Fecha objetivo', 'date')}
        </>
      )}
      {['folder', 'note', 'idea', 'file', 'shortcut'].includes(k) && (
        <>
          {k === 'file' && field('title', 'Título opcional')}
          {choose('parent', 'Carpeta', folders, 'Raíz del proyecto')}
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
                        checks: x.checks?.map((old, j) => (j === i ? { ...old, text: e.target.value } : old)),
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
          {['idea', 'note'].includes(k) && field('link', 'Enlace', 'url', 'https://')}
          {toggle('pin', 'Fijar al principio')}
          {numberField('order', 'Orden')}
        </>
      )}
      {k === 'task' && (
        <>
          {dates}
          {people}
          {choose(
            'related',
            'Vincular a',
            list.filter((i) => i.id !== x.id),
            'Sin vínculo',
          )}
          {vendor}
          {toggle('done', 'Completada')}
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
          {vendor}
          {numberField('order', 'Orden personalizado')}
        </>
      )}
      {k === 'guest' && (
        <>
          <div className="grid2">
            {field('group', 'Grupo')}
            {choose('person', 'De parte de', ['Rafa', 'Deyi', 'Ambos'], 'Sin especificar')}
          </div>
          {choose('status', 'Asistencia', ['Por confirmar', 'Confirmado', 'No asistirá'])}
          {toggle('minor', 'Menor de edad')}
          {toggle('invited', 'Invitación entregada')}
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
          <details>
            <summary>Más detalles</summary>
            {field('diet', 'Restricciones alimentarias')}
            {toggle('excluded', 'Sin impacto financiero')}
          </details>
        </>
      )}
      {k === 'vendor' && (
        <>
          {field('category', 'Categoría')}
          {field('contact', 'Contacto')}
          {field('phone', 'Teléfono y WhatsApp', 'tel')}
          {field('link', 'Sitio web', 'url')}
          {field('status', 'Estado')}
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
      {!['project', 'shortcut', 'folder', 'note'].includes(k) && notes}
      {!['project', 'folder', 'goal', 'shortcut', 'rate'].includes(k) &&
        !(k === 'expense' && x.draft) &&
        attachments}
      {issue && <div className="error">{issue}</div>}
      {error && (
        <>
          <small>Sin guardar · {error}</small>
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
        {movement && !x.rev && (
          <button type="button" className="btn" disabled={busy || pending} onClick={(e) => submit(e, true)}>
            Borrador
          </button>
        )}
        <button className="primary grow" disabled={busy || pending}>
          {busy
            ? 'Guardando…'
            : pending
              ? 'Subiendo…'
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

export function Detail({ item: x, limited = false }: { item: Item; limited?: boolean }) {
  const { s, rows, run, save, show, open, create, busy, nav } = useApp()
  const k = x.kind,
    [text, comment] = useState(''),
    [reason, why] = useState('')
  const vendor = rows.find((i) => i.id === x.vendor),
    parent = rows.find((i) => i.id === x.related),
    contract = rows.find((i) => i.id === x.expense)
  const stat = statement(rows, x),
    linked = rows.filter((i) => i.vendor === x.id || i.related === x.id),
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
        <Status value={k === 'expense' ? stat.status : x.draft ? 'Borrador' : x.status} />
        <small>
          {x.by} · {stamp(x.time)}
        </small>
        {x.pin && <Pin size={15} />}
      </div>
      {k === 'expense' && (
        <>
          <div className="trio">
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
          <strong>Pagos y comprobantes</strong>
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
          {!x.cancelled && !x.draft && (
            <button className="link" onClick={() => show('Editar', { ...x, cancelled: true })}>
              Cancelar contrato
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
              title={x.group || 'Sin grupo'}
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
      {x.person && ['guest', 'payment', 'refund', 'saving', 'task', 'event'].includes(k) && (
        <strong>{x.person}</strong>
      )}
      {x.hour && (
        <p>
          {x.hour} {x.end && '– ' + x.end} · {x.place}
        </p>
      )}
      {k === 'task' && !limited && (
        <button className="btn" onClick={() => save([{ ...x, done: !x.done }])}>
          {x.done ? 'Reabrir' : 'Completar tarea'}
        </button>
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
      {!limited &&
        [vendor, parent, contract, ...linked].map(
          (i) =>
            i && (
              <div key={i.id} className="card">
                <Row title={i.title} info={types[i.kind]} onClick={() => open(i)} />
              </div>
            ),
        )}
      {(!limited || s.me?.comment) && (
        <>
          <Head title="Comentarios" />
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
