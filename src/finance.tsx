import { useState } from 'react'
import {
  Wallet,
  Users,
  User,
  Plus,
  Receipt,
  Target,
  ChartNoAxesCombined,
  Landmark,
  ArrowRightLeft,
  PiggyBank,
  ChevronRight,
} from 'lucide-react'
import { Update, useApp, Head, Row, Seg, Empty, Status, Filter, Progress, Field, Select } from './ui'
import {
  balances,
  statement,
  money,
  funds,
  clean,
  sum,
  today,
  dateText,
  types,
  isMove,
  upcoming,
  type Item,
} from './domain'
import { Detail } from './records'

export function Finance() {
  const { rows, project, nav, open, show, create, tab } = useApp()
  const [q, search] = useState(''),
    [scope, filter] = useState(project.title),
    [category, cat] = useState(''),
    [selected, pick] = useState('')
  const b = balances(rows),
    goals = rows.filter((i) => i.kind === 'goal'),
    expenses = rows.filter(
      (i) => i.kind === 'expense' && (scope === 'Todos los proyectos' || i.project === project.id),
    )
  const filtered = expenses.filter(
    (i) =>
      (scope !== 'Pendientes' || ((statement(rows, i).remaining ?? 1) > 0 && !i.draft)) &&
      (!category || (i.category || 'Sin categoría') === category) &&
      clean(i.title + ' ' + (rows.find((v) => v.id === i.vendor)?.title || '')).includes(clean(q)),
  )
  const current = filtered.find((i) => i.id === selected) || filtered[0]
  const committed = sum(
    filtered.filter((i) => !i.draft),
    (i) => i.amount || 0,
  )
  const section = tab || 'Resumen'
  const panel = (
    <div className="card">
      <Head title="Fondos · ¿de quién es?" action="Ver detalle" click={() => show('Movimientos')} />
      {funds.map((f, i) => (
        <Row
          key={f}
          icon={i === 2 ? Users : User}
          title={f}
          info={i === 2 ? 'Fondo común' : 'Individual'}
          end={<b>{money(b.byFund[i])}</b>}
          onClick={() => show('Movimientos')}
        />
      ))}
    </div>
  )
  const locations = (
    <div className="card">
      <Head title="Ubicaciones · ¿dónde está?" />
      {b.locations.size ? (
        [...b.locations].map(([name, value]) => (
          <Row
            key={name}
            icon={Landmark}
            title={name}
            info={<Progress n={value} total={b.total} />}
            end={<b>{money(value)}</b>}
          />
        ))
      ) : (
        <p className="pad">Aún sin ubicaciones.</p>
      )}
    </div>
  )
  return (
    <div className="split">
      <div className="content finance">
        <Update />
        <div className="fin-summary">
          <button className="savings" onClick={() => show('Movimientos')}>
            <span>Ahorro total de ambos</span>
            <span className="amount">{money(b.total)}</span>
            <small>Rafa + Deyi + Conjunto</small>
          </button>
          <div className="desktop">{panel}</div>
          <div className="desktop">{locations}</div>
        </div>
        <div className="finance-tools">
          <Seg values={['Resumen', 'Metas', 'Gastos']} value={section} set={(t) => nav('Finanzas', t)} />
          <div className="line desktop">
            <button className="link" onClick={() => create('saving')}>
              <PiggyBank />
              Ahorro
            </button>
            <button className="link" onClick={() => create('transfer')}>
              <ArrowRightLeft />
              Transferir
            </button>
            <button className="link" onClick={() => show('Proyección')}>
              <ChartNoAxesCombined />
              Proyección
            </button>
          </div>
        </div>
        {section === 'Resumen' && (
          <>
            <div className="mobile stack">
              {panel}
              {locations}
            </div>
            <div className="grid2 finance-extra">
              <button className="btn" onClick={() => create('saving')}>
                <PiggyBank />
                Ahorro
              </button>
              <button className="btn" onClick={() => create('transfer')}>
                <ArrowRightLeft />
                Transferir
              </button>
            </div>
            <div className="card pad allocation">
              <div className="line">
                <strong>Metas · ¿para qué es?</strong>
                <button className="link" onClick={() => show('Distribuir ahorro')}>
                  Distribuir ahorro
                </button>
              </div>
              <Progress n={b.total - b.free} total={b.total} />
              <div className="line wrap">
                {goals.map((g) => (
                  <button key={g.id} onClick={() => nav('Finanzas', 'Metas')}>
                    {g.title} · {money(g.allocated || 0)}
                  </button>
                ))}
                <b>
                  {b.free < 0 ? 'Por redistribuir' : 'Libres'} · {money(Math.abs(b.free))}
                </b>
              </div>
            </div>
            <button className="btn finance-extra" onClick={() => show('Proyección')}>
              <ChartNoAxesCombined />
              Proyección mensual
            </button>
          </>
        )}
        {section === 'Metas' ? (
          <>
            {goals.map((g) => (
              <Goal key={g.id} x={g} />
            ))}
            <div className="card">
              <Row
                icon={Wallet}
                title={b.free < 0 ? 'Por redistribuir' : 'Libres'}
                end={money(Math.abs(b.free))}
              />
            </div>
            <button className="btn" onClick={() => create('goal')}>
              <Plus />
              Nueva meta
            </button>
            <button className="primary" onClick={() => show('Distribuir ahorro')}>
              Distribuir ahorro
            </button>
          </>
        ) : (
          <>
            <Head title="Gastos" action="+ Gasto o pago" click={() => show('Gasto o pago')} />
            <div className="expense-filters">
              <Filter q={q} set={search} hint="Buscar gasto o proveedor" />
              <Seg
                chips
                values={[project.title, 'Todos los proyectos', 'Pendientes']}
                value={scope}
                set={filter}
              />
              <Select
                label="Categoría"
                value={category}
                set={cat}
                values={[...new Set(expenses.map((i) => i.category || 'Sin categoría'))]}
                none="Todas"
              />
            </div>
            <div className="line wrap">
              <small>
                {filtered.length} gastos · {filtered.filter((i) => i.draft).length} borradores ·{' '}
                {filtered.filter((i) => !i.draft && i.amount == null).length} sin monto
              </small>
              <small>Comprometido {money(committed)}</small>
            </div>
            {scope !== 'Todos los proyectos' && project.amount != null && (
              <div className="notice">
                Presupuesto restante{' '}
                {money(
                  project.amount -
                    sum(
                      expenses.filter((i) => !i.draft),
                      (i) => i.amount || 0,
                    ),
                )}
              </div>
            )}
            {filtered.length ? (
              <>
                <div className="card table-desktop">
                  <div className="expense-table header-row">
                    {['Concepto', 'Categoría', 'Total', 'Pagado', 'Pendiente', 'Estado'].map((v) => (
                      <span key={v}>{v}</span>
                    ))}
                  </div>
                  {filtered.map((i) => {
                    const a = statement(rows, i)
                    return (
                      <button
                        key={i.id}
                        className={'expense-table ' + (i.id === current?.id ? 'chosen' : '')}
                        onClick={() => pick(i.id)}
                      >
                        <strong>{i.title}</strong>
                        <small>{i.category || 'Sin categoría'}</small>
                        <span>{money(i.amount)}</span>
                        <span>{money(a.paid)}</span>
                        <span>{money(a.remaining)}</span>
                        <span>
                          <Status value={a.status} />
                        </span>
                      </button>
                    )
                  })}
                </div>
                <div className="card table-mobile">
                  {filtered.map((i) => {
                    const a = statement(rows, i)
                    return (
                      <Row
                        key={i.id}
                        icon={Receipt}
                        title={i.title}
                        info={
                          <>
                            {i.category || 'Sin categoría'} · {money(a.paid)} de {money(i.amount)}
                            <Progress n={a.paid} total={i.amount} />
                          </>
                        }
                        end={
                          <span className="right">
                            <b>{money(a.remaining)}</b>
                            <Status value={a.status} />
                          </span>
                        }
                        onClick={() => (matchMedia('(min-width:1180px)').matches ? pick(i.id) : open(i))}
                      />
                    )
                  })}
                </div>
              </>
            ) : (
              <Empty
                icon={Receipt}
                title="Sin gastos"
                text="Registra una compra, un contrato o un comprobante."
                button="Agregar gasto"
                click={() => show('Gasto o pago')}
              />
            )}
          </>
        )}
      </div>
      <aside className="pane desktop">
        {current && section !== 'Metas' ? (
          <Detail item={current} key={current.id} />
        ) : (
          <>
            <h2>Movimientos recientes</h2>
            <MovementList limit={7} />
            <button className="btn wide" onClick={() => show('Movimientos')}>
              Ver movimientos
            </button>
          </>
        )}
      </aside>
    </div>
  )
}
function Goal({ x }: { x: Item }) {
  const { rows, open, project } = useApp()
  const [calc, toggle] = useState(false),
    [m, months] = useState('1')
  const amount = x.allocated || 0,
    missing = Math.max(0, (x.amount || 0) - amount),
    paid = sum(
      rows.filter((i) => i.kind === 'payment' && i.goal === x.id && !i.draft),
      (i) => i.amount || 0,
    )
  return (
    <div className="card pad stack">
      <button className="line" onClick={() => open(x)}>
        <h2>{x.title}</h2>
        <ChevronRight />
      </button>
      <div className="line">
        <b>{money(amount)} destinados</b>
        <Status value={'Objetivo ' + money(x.amount)} />
      </div>
      <Progress n={amount} total={x.amount} />
      <small>
        {dateText(x.date)} · Pagos acumulados {money(paid)}
      </small>
      <button className="btn" onClick={() => toggle(!calc)}>
        <Target />
        Calcular ahorro mensual
      </button>
      {calc && (
        <>
          {!x.date || x.date >= today(project.zone) ? (
            <>
              <Field label="Meses de aportación" value={m} set={months} type="number" min={1} />
              <b>{money(Math.ceil(missing / Math.max(1, Number(m))))} al mes</b>
            </>
          ) : (
            <b>Faltan {money(missing)}</b>
          )}
          <small>Para cubrir el gasto faltan {money(Math.max(0, missing - paid))}</small>
        </>
      )}
    </div>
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
          title={i.title}
          info={types[i.kind] + ' · ' + (i.draft ? 'Borrador' : dateText(i.date))}
          end={money(i.amount)}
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
      <div className="notice">Libres {money(b.total - sum(goals, allocated))}</div>
      {goals.length ? (
        <button
          className="primary"
          disabled={busy}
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
