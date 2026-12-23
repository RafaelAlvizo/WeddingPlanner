import { useState } from 'react'
import {
  Plus,
  Receipt,
  Target,
  ChevronRight,
  Landmark,
  ArrowRightLeft,
  ChartNoAxesCombined,
  SlidersHorizontal,
  ArrowDownLeft,
  ArrowUpRight,
  PiggyBank,
} from 'lucide-react'
import { Update, useApp, Head, Row, Seg, Status, Filter, Progress, Field, Select } from './ui'
import {
  balances,
  statement,
  money,
  funds,
  clean,
  sum,
  today,
  dateText,
  isMove,
  upcoming,
  type Item,
} from './domain'
import { Detail } from './records'

export const freeLabel = (n: number) => money(Math.abs(n)) + (n < 0 ? ' por redistribuir' : ' libres')
export function Rings() {
  return (
    <svg
      className="rings"
      viewBox="0 0 144 115"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.15"
      aria-hidden="true"
    >
      <g transform="rotate(-24 70 56)">
        <circle cx="55" cy="63" r="30" />
        <circle cx="55" cy="63" r="26" />
        <path d="M69 43a30 30 0 1 1 -5 25 M73 45a26 26 0 1 1 -5 21" />
        <path d="M51 33 41 22l6-7h16l6 7-10 11M41 22h28m-22-7 8 18 8-18M50 22l5-7 5 7" />
      </g>
      <path d="M98 5q0 12-9 12 9 0 9 12 0-12 9-12-9 0-9-12ZM22 70q0 8-6 8 6 0 6 8 0-8 6-8-6 0-6-8ZM121 30v10m-5-5h10" />
    </svg>
  )
}
export function Finance() {
  const { tab, nav, show, create, rows, project } = useApp()
  const section = tab || 'Ahorros'
  const b = balances(rows)
  const goals = rows.filter((i) => i.kind === 'goal')
  const [selected, pick] = useState('')
  const current = rows.find((i) => i.id === selected && i.kind === 'expense')
  const started = rows.some((i) => isMove(i) && !i.draft)
  return (
    <div className="split">
      <div className="content finance stack">
        <Seg values={['Ahorros', 'Gastos', 'Metas']} value={section} set={(v) => nav('Finanzas', v)} />
        {section === 'Ahorros' && (
          <>
            <section className="balance-cover">
              <button
                className={'balance-link' + (money(b.total).length > 10 ? ' long-amount' : '')}
                onClick={() => show('Movimientos')}
              >
                <span>
                  Ahorro total <ChevronRight size={16} />
                </span>
                <b className="amount">{money(b.total)}</b>
              </button>
              <Rings />
              <div className="fund-line">
                {funds.map((f, i) => (
                  <div key={f}>
                    <small>{f}</small>
                    <strong>{money(b.byFund[i])}</strong>
                  </div>
                ))}
              </div>
            </section>
            <div className="line actions-pair">
              <button className="primary grow" onClick={() => create(started ? 'saving' : 'opening')}>
                <Plus />
                {started ? 'Aportar' : 'Registrar saldo inicial'}
              </button>
              {started && (
                <button className="btn grow" onClick={() => create('transfer')}>
                  <ArrowRightLeft />
                  Transferir
                </button>
              )}
            </div>
            <section className="ledger">
              <Row
                icon={Target}
                title={goals.length ? freeLabel(b.free) : 'Crear una meta'}
                info={goals.length ? money(b.total - b.free) + ' en metas' : 'Aparten una parte del ahorro'}
                onClick={() => (goals.length ? nav('Finanzas', 'Metas') : create('goal'))}
              />
              {!!b.locations.size && (
                <details className="places">
                  <summary>
                    <Landmark />
                    Dónde está el dinero
                  </summary>
                  {[...b.locations].map(([name, value]) => (
                    <Row
                      key={name}
                      title={name}
                      info={<Progress n={value} total={b.total} />}
                      end={<b>{money(value)}</b>}
                    />
                  ))}
                </details>
              )}
              <Row icon={ChartNoAxesCombined} title="Proyección mensual" onClick={() => show('Proyección')} />
            </section>
            <section className="under-panel">
              <Head
                title="Movimientos"
                action={started ? 'Ver todos' : ''}
                click={() => show('Movimientos')}
              />
              <MovementList limit={5} />
            </section>
          </>
        )}
        {section === 'Gastos' && <Expenses key={project.id} select={pick} selected={current?.id} />}
        {section === 'Metas' && (
          <>
            <div className="free-line">
              <small>{b.free < 0 ? 'Por redistribuir' : 'Disponible para metas'}</small>
              <b className="amount">{money(Math.abs(b.free))}</b>
              {!!goals.length && (
                <button className="link" onClick={() => show('Distribuir ahorro')}>
                  <SlidersHorizontal size={17} />
                  Distribuir ahorro
                </button>
              )}
            </div>
            <button className="primary" onClick={() => create('goal')}>
              <Plus />
              Nueva meta
            </button>
            {goals.length ? (
              goals.map((g) => <Goal key={g.id} x={g} />)
            ) : (
              <div className="quiet">
                <Target size={30} />
                <h2>¿Para qué ahorramos?</h2>
                <p>Elijan un objetivo y cuánto apartar hoy. Podrán ajustarlo cuando quieran.</p>
              </div>
            )}
          </>
        )}
        <Update />
      </div>
      <aside className="pane desktop">
        {current && section === 'Gastos' ? (
          <Detail item={current} key={current.id} />
        ) : (
          <>
            <Head title="Movimientos" action="Ver todos" click={() => show('Movimientos')} />
            <MovementList limit={9} />
          </>
        )}
      </aside>
    </div>
  )
}

function Expenses({ select, selected }: { select: (id: string) => void; selected?: string }) {
  const { rows, project, open, create, show } = useApp()
  const [q, search] = useState(''),
    [category, cat] = useState(''),
    [filter, setFilter] = useState('Todos'),
    [all, setAll] = useState(false),
    [tools, toggle] = useState(false)
  const projects = rows.filter((i) => i.kind === 'project')
  const expenses = rows.filter((i) => i.kind === 'expense' && (all || i.project === project.id))
  const active = expenses.filter((i) => !i.draft)
  const committed = sum(active, (i) => i.amount || 0)
  const remaining = sum(active, (i) => statement(rows, i).remaining || 0)
  const noAmount = active.filter((i) => i.amount == null).length
  const filters = Boolean(q || category || all || filter !== 'Todos')
  function change(f: () => void) {
    select('')
    f()
  }
  const filtered = expenses
    .map((item) => ({
      item,
      stat: statement(rows, item),
      vendor: rows.find((v) => v.id === item.vendor)?.title,
      goal: rows.find((v) => v.id === item.goal)?.title,
    }))
    .filter(
      ({ item: i, stat, vendor, goal }) =>
        (filter === 'Todos' ||
          (filter === 'Borradores'
            ? i.draft
            : filter === 'Pagados'
              ? stat.status === 'Pagado'
              : !i.draft && (stat.remaining ?? 1) > 0)) &&
        (!category || (i.category || 'Sin categoría') === category) &&
        clean([i.title, i.category, goal, vendor].join(' ')).includes(clean(q.trim())),
    )
    .sort(
      (a, b) =>
        (a.stat.pending[0]?.date || 'z').localeCompare(b.stat.pending[0]?.date || 'z') ||
        b.item.time - a.item.time,
    )
  return (
    <>
      <div className="expense-total">
        <small>Por pagar · {all ? 'Todos los proyectos' : project.title}</small>
        <b className="amount">{money(remaining)}</b>
        <small>
          {money(committed)} comprometidos{noAmount > 0 && ' · ' + noAmount + ' sin monto'}
        </small>
        {!all && project.amount != null && (
          <small>Presupuesto restante · {money(project.amount - committed)}</small>
        )}
      </div>
      <div className="line">
        <button className="primary grow" onClick={() => create('expense')}>
          <Plus />
          Nuevo gasto
        </button>
        {(expenses.length > 0 || projects.length > 1) && (
          <button className="btn" aria-expanded={tools} onClick={() => toggle(!tools)}>
            <SlidersHorizontal size={17} />
            Filtros{filters ? ' ·' : ''}
          </button>
        )}
      </div>
      {tools && (
        <div className="stack">
          <Filter q={q} set={(v) => change(() => search(v))} hint="Gasto, proveedor o meta" />
          <div className="grid2">
            <Select
              label="Estado"
              value={filter}
              set={(v) => change(() => setFilter(v))}
              values={['Todos', 'Pendientes', 'Pagados', 'Borradores']}
            />
            <Select
              label="Categoría"
              value={category}
              set={(v) => change(() => cat(v))}
              values={[...new Set(expenses.map((i) => i.category || 'Sin categoría'))]}
              none="Todas"
            />
          </div>
          {projects.length > 1 && (
            <label className="toggle">
              <input
                type="checkbox"
                checked={all}
                onChange={() =>
                  change(() => {
                    setAll(!all)
                    cat('')
                  })
                }
              />
              Todos los proyectos
            </label>
          )}
        </div>
      )}
      {filters && (
        <button
          className="link"
          onClick={() =>
            change(() => {
              setAll(false)
              search('')
              cat('')
              setFilter('Todos')
            })
          }
        >
          Quitar filtros · {filtered.length} resultados
        </button>
      )}
      {filtered.length ? (
        <div className="ledger expenses">
          {filtered.map(({ item: i, stat: a, vendor, goal }) => (
            <button
              className={'entry line ' + (i.id === selected ? 'selected' : '')}
              key={i.id}
              onClick={() => (matchMedia('(min-width:1180px)').matches ? select(i.id) : open(i))}
            >
              <span className="grow">
                <strong>{i.title}</strong>
                <small>
                  {[vendor || i.category, goal, all && projects.find((p) => p.id === i.project)?.title]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
                <small>
                  {a.pending.length
                    ? 'Vence ' + dateText(a.pending[0].date)
                    : a.paid && a.remaining !== 0
                      ? 'Pagado ' + money(a.paid)
                      : ''}
                </small>
                {a.paid > 0 && a.remaining !== 0 && <Progress n={a.paid} total={i.amount} />}
              </span>
              <span className="right">
                <b>{money(i.draft ? i.amount : a.recover || a.remaining || i.amount)}</b>
                <Status value={a.status} />
              </span>
              <ChevronRight size={16} />
            </button>
          ))}
        </div>
      ) : !filters ? (
        <div className="quiet">
          <Receipt size={30} />
          <h2>Aún no hay gastos</h2>
          <p>Registra un pago o anota cuánto falta pagar y cuándo vence.</p>
          {project.amount == null && (
            <button className="link" onClick={() => show('Editar', project)}>
              Definir presupuesto
            </button>
          )}
        </div>
      ) : (
        <p>Sin resultados.</p>
      )}
    </>
  )
}

function Goal({ x }: { x: Item }) {
  const { open, create } = useApp()
  const n = x.allocated || 0
  return (
    <article className="goal">
      <button className="wide" onClick={() => open(x)}>
        <span className="line">
          <h2>{x.title}</h2>
          <ChevronRight size={18} />
        </span>
        <span className="line">
          <strong>
            {money(n)} de {money(x.amount)}
          </strong>
          {!!x.amount && <b>{Math.round((n * 100) / x.amount)}%</b>}
        </span>
        <Progress n={n} total={x.amount} />
        {x.date && <small>{dateText(x.date)}</small>}
      </button>
      <div className="line">
        <button className="link" onClick={() => create('saving', { goal: x.id, project: x.project })}>
          <PiggyBank size={18} />
          Aportar
        </button>
        <button className="link" onClick={() => create('expense', { goal: x.id, project: x.project })}>
          <Plus size={18} />
          Gasto
        </button>
      </div>
    </article>
  )
}
function MovementList({ limit }: { limit?: number }) {
  const { rows, open } = useApp()
  const items = rows
    .filter(isMove)
    .sort((a, b) => b.time - a.time)
    .slice(0, limit)
  return items.length ? (
    <>
      {items.map((i) => (
        <Row
          key={i.id}
          icon={i.kind === 'transfer' ? ArrowRightLeft : i.kind === 'payment' ? ArrowUpRight : ArrowDownLeft}
          title={i.title}
          info={[i.parts?.[0]?.fund, i.draft ? 'Borrador' : dateText(i.date)].filter(Boolean).join(' · ')}
          end={
            <b>
              {!i.draft && !i.prior && i.kind !== 'transfer' && (i.kind === 'payment' ? '−' : '+')}
              {money(i.amount)}
            </b>
          }
          onClick={() => open(i)}
        />
      ))}
    </>
  ) : (
    <p className="pad">Aún no hay movimientos.</p>
  )
}
export function MoneyModal() {
  const { modal, save, rows, project, create, busy } = useApp()
  const b = balances(rows),
    goals = rows.filter((i) => i.kind === 'goal'),
    [method, set] = useState('Monto'),
    [values, edit] = useState<Record<string, string>>({})
  const [forecast, simulate] = useState<Record<string, string>>({})
  const scheduled = upcoming(rows),
    start = today(project.zone).slice(0, 7)
  let running = b.total,
    first = ''
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(start + '-01T12:00Z')
    d.setUTCMonth(d.getUTCMonth() + i)
    const month = d.toISOString().slice(0, 7)
    const payments = sum(
      scheduled.filter((v) => v.date.slice(0, 7) === month),
      (v) => v.amount,
    )
    running += Math.round(Number(forecast[month] || 0) * 100) - payments
    if (running < 0 && !first) first = month
    return { month, payments, total: running }
  })
  if (modal === 'Proyección')
    return (
      <div className="stack">
        <small>Simulación de todos los proyectos. Solo se descuentan los pagos calendarizados.</small>
        <div className="notice">
          {first ? 'Primer déficit · ' + first : 'Sin déficit en los próximos 12 meses'}
        </div>
        {months.map((m) => (
          <div className="line" key={m.month}>
            <Field
              label={m.month + ' · Aportación'}
              type="number"
              min={0}
              step={0.01}
              value={forecast[m.month] || ''}
              set={(v) => simulate({ ...forecast, [m.month]: v })}
            />
            <div className="right">
              <small>Pagos {money(m.payments)}</small>
              <b>{money(m.total)}</b>
            </div>
          </div>
        ))}
        <h3>Sin calendario completo</h3>
        {rows
          .filter((i) => i.kind === 'expense' && !i.draft)
          .map((i) => {
            const a = statement(rows, i)
            return (
              (a.remaining == null || (a.remaining || 0) > sum(a.pending, (d) => d.amount)) && (
                <Row
                  key={i.id}
                  title={i.title}
                  end={
                    a.remaining == null ? 'Sin monto' : money(a.remaining - sum(a.pending, (d) => d.amount))
                  }
                />
              )
            )
          })}
      </div>
    )
  if (modal === 'Movimientos')
    return (
      <div className="stack">
        <h2>{money(b.total)}</h2>
        <div className="card">
          {[...b.buckets].map(([k, n]) => (
            <Row key={k} title={k} end={money(n)} />
          ))}
        </div>
        <button className="btn" onClick={() => create('opening')}>
          <Plus />
          Registrar saldo inicial
        </button>
        <div className="card">
          <MovementList />
        </div>
      </div>
    )
  const allocated = (g: Item) =>
    values[g.id] == null
      ? g.allocated || 0
      : Math.round(Number(values[g.id]) * (method === 'Monto' ? 100 : b.total / 100))
  const free = b.total - sum(goals, allocated)
  return (
    <div className="stack">
      <p>Total {money(b.total)}. Los porcentajes se convierten a montos al guardar.</p>
      <Seg
        value={method}
        values={['Monto', 'Porcentaje']}
        set={(v) => {
          set(v)
          edit({})
        }}
      />
      {goals.map((g) => (
        <div className="line" key={g.id}>
          <Field
            label={g.title}
            value={
              values[g.id] ??
              (method === 'Monto'
                ? (g.allocated || 0) / 100
                : (((g.allocated || 0) * 100) / (b.total || 1)).toFixed(2))
            }
            set={(v) => edit({ ...values, [g.id]: v })}
            min={0}
            step={0.01}
            type="number"
          />
          <b>{money(allocated(g))}</b>
        </div>
      ))}
      <div className={free < 0 ? 'error' : 'notice'}>
        {free < 0 ? 'Reduce la asignación en ' + money(-free) : freeLabel(free)}
      </div>
      {goals.length ? (
        <button
          className="primary"
          disabled={busy || free < 0 || !Number.isSafeInteger(free) || goals.some((g) => allocated(g) < 0)}
          onClick={() => save(goals.map((g) => ({ ...g, allocated: allocated(g) })))}
        >
          Guardar distribución
        </button>
      ) : (
        <button className="btn" onClick={() => create('goal')}>
          Nueva meta
        </button>
      )}
    </div>
  )
}
