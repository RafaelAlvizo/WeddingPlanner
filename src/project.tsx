import { useState } from 'react'
import { signOut } from 'firebase/auth'
import {
  Folder,
  FileText,
  Users,
  Map as MapIcon,
  Store,
  Check,
  CheckCircle,
  Calendar,
  Lightbulb,
  Clock,
  Image as Picture,
  Link,
  Plus,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  Receipt,
  Share,
  ArrowLeft,
  Search,
  Pin,
} from 'lucide-react'
import { auth, pref } from './client'
import { Update, useApp, Empty, Filter, Head, Photo, Row, Seg, Select, Status, Toggle } from './ui'
import {
  clean,
  getPlan,
  seats,
  statement,
  types,
  money,
  dateText,
  path,
  today,
  upcoming,
  sum,
  modules,
  decisions,
  type Item,
} from './domain'
import { Detail } from './records'
import { PlanView } from './plan'

const libraryKinds = ['note', 'idea', 'folder', 'shortcut', 'file']
const categoryIcons = { note: FileText, folder: Folder, file: Picture, idea: Lightbulb, shortcut: Link }
function matches(i: Item, q: string) {
  return clean(
    [
      i.title,
      i.body?.replace(/<[^>]+>/g, ' '),
      i.notes,
      i.contact,
      i.group,
      i.category,
      i.link,
      i.files?.map((f) => f.name),
      i.comments?.map((c) => c.text),
      i.objects?.map((o) => o.name),
    ].join(' '),
  ).includes(clean(q.trim()))
}
export function Library({ items, view }: { items: Item[]; view: string }) {
  const { open, list } = useApp()
  return (
    <div className={view === 'Lista' ? 'card' : 'library ' + (view === 'Galería' ? 'gallery' : '')}>
      {items.map((i) => {
        const I = categoryIcons[i.kind as keyof typeof categoryIcons] || FileText,
          file = i.files?.find((f) => f.type.startsWith('image/'))
        const info =
          i.kind === 'folder'
            ? list.filter((v) => v.parent === i.id).length + ' elementos'
            : types[i.kind] + ' · ' + i.by
        return view === 'Lista' ? (
          <Row key={i.id} title={i.title} icon={I} info={info} onClick={() => open(i)} />
        ) : (
          <button className="card lib-item" key={i.id} onClick={() => open(i)}>
            {file ? (
              <Photo file={file} />
            ) : (
              <div className="placeholder">
                <I size={32} />
              </div>
            )}
            <div className="caption">
              <strong>
                {i.pin && <Pin size={15} />}
                {i.title}
              </strong>
              <small>{info}</small>
              {i.status && <Status value={i.status} />}
              {view === 'Tarjetas' && <p>{i.notes}</p>}
            </div>
          </button>
        )
      })}
    </div>
  )
}
export function Project() {
  const { rows, list, project, nav, create, show, open, save, folder, page } = useApp()
  const current = list.find((i) => i.id === folder)
  const key = 'view-' + project.id + folder
  const [view, change] = useState(pref(key) || 'Cuadrícula'),
    [q, search] = useState(''),
    [filter, set] = useState('Todas'),
    [multi, toggle] = useState(false),
    [picked, choose] = useState<string[]>([])
  const guests = list.filter((i) => i.kind === 'guest'),
    confirmed = guests.filter((i) => i.status === 'Confirmado').length
  const plan = getPlan(list, project),
    chairs = seats(plan),
    unseated = guests.filter((g) => !chairs.some((c) => c.guest === g.id))
  const vendors = list.filter((i) => i.kind === 'vendor')
  if (page === 'Invitados' || page === 'Proveedores') {
    const people = page === 'Invitados',
      kind = people ? 'guest' : 'vendor'
    const results = (people ? guests : vendors).filter(
      (i) =>
        matches(i, q) &&
        (!people ||
          filter === 'Todas' ||
          (filter === 'Sin asiento' && unseated.includes(i)) ||
          filter === i.status),
    )
    return (
      <div className="content stack">
        <div className="line">
          <button className="link" onClick={() => nav('Proyecto')}>
            <ArrowLeft /> Proyecto
          </button>
          <button className="btn" onClick={() => create(kind)}>
            <Plus />
            {types[kind]}
          </button>
        </div>
        {people && (
          <>
            <div className="trio">
              {[confirmed, guests.filter((i) => i.status === 'Por confirmar').length, unseated.length].map(
                (n, i) => (
                  <div className="card pad" key={i}>
                    <h2>{n}</h2>
                    <small>{['Confirmados', 'Por confirmar', 'Sin asiento'][i]}</small>
                  </div>
                ),
              )}
            </div>
            <Seg
              chips
              values={['Todas', 'Confirmado', 'Por confirmar', 'Sin asiento', 'No asistirá']}
              value={filter}
              set={set}
            />
          </>
        )}
        <Filter q={q} set={search} hint={people ? 'Buscar invitado' : 'Buscar proveedor'} />
        {people && !!guests.length && (
          <div className="line">
            <small>
              {guests.length} personas · {chairs.length} plazas
            </small>
            <button className="link" onClick={() => toggle(!multi)}>
              {multi ? 'Cancelar' : 'Selección múltiple'}
            </button>
          </div>
        )}
        {multi && (
          <button
            className="btn"
            disabled={!picked.length}
            onClick={async () => {
              if (
                await save(guests.filter((i) => picked.includes(i.id)).map((i) => ({ ...i, excluded: true })))
              ) {
                toggle(false)
                choose([])
              }
            }}
          >
            Sin impacto financiero · {picked.length}
          </button>
        )}
        {results.length ? (
          <div className="card">
            {results.map((g) => {
              const spot = chairs.find((c) => c.guest === g.id),
                expenses = list.filter((i) => i.kind === 'expense' && i.vendor === g.id)
              const details = people
                ? [g.group, g.person, spot ? spot.table.name + ' · silla ' + (spot.index + 1) : 'Sin asiento']
                    .filter(Boolean)
                    .join(' · ')
                : [
                    g.category,
                    g.contact,
                    'Pagado ' + money(sum(expenses, (i) => statement(rows, i).paid)),
                    'Pendiente ' + money(sum(expenses, (i) => statement(rows, i).remaining || 0)),
                  ]
                    .filter(Boolean)
                    .join(' · ')
              return (
                <Row
                  key={g.id}
                  title={g.title}
                  info={details}
                  onClick={() =>
                    multi
                      ? choose(picked.includes(g.id) ? picked.filter((v) => v !== g.id) : [...picked, g.id])
                      : open(g)
                  }
                  end={<Status value={g.status} />}
                >
                  <span className="initial">
                    {multi ? (
                      picked.includes(g.id) ? (
                        <Check />
                      ) : (
                        '○'
                      )
                    ) : people ? (
                      g.title
                        .split(' ')
                        .slice(0, 2)
                        .map((n) => n[0])
                        .join('')
                    ) : (
                      <Store />
                    )}
                  </span>
                </Row>
              )
            })}
          </div>
        ) : (
          <Empty
            icon={people ? Users : Store}
            title={q ? 'Sin coincidencias' : 'Sin registros'}
            button={'Agregar ' + types[kind].toLowerCase()}
            click={() => create(kind)}
          />
        )}
        {people && (
          <>
            <Head title="Costos por persona" action="+ Servicio" click={() => create('rate')} />
            <div className="card">
              {list
                .filter((v) => v.kind === 'rate')
                .map((i) => (
                  <Row
                    key={i.id}
                    title={i.title}
                    info={i.status + ' · ' + money(i.unit) + ' por persona'}
                    onClick={() => open(i)}
                  />
                ))}
            </div>
          </>
        )}
      </div>
    )
  }
  const ideas = page === 'Ideas'
  const items = list
    .filter(
      (i) =>
        matches(i, q) &&
        (ideas
          ? i.kind === 'idea' && (filter === 'Todas' || i.status === filter)
          : libraryKinds.includes(i.kind) && (i.parent || '') === (current?.id || '')),
    )
    .sort((a, b) => Number(!!b.pin) - Number(!!a.pin) || (a.order || 0) - (b.order || 0) || b.time - a.time)
  const summary = [
    confirmed + ' confirmados · ' + guests.length + ' personas',
    plan?.title || 'Crear primera versión',
    vendors.length + ' proveedores',
    list.filter((v) => v.kind === 'event').length + ' actividades',
    list.filter((v) => v.kind === 'idea').length + ' ideas',
    list.filter((v) => v.kind === 'task' && !v.done).length + ' pendientes',
  ]
  return (
    <div className="split">
      <div className="content stack">
        {ideas ? (
          <div className="line">
            <button className="link" onClick={() => nav('Proyecto')}>
              <ArrowLeft />
              Proyecto
            </button>
            <button className="btn" onClick={() => create('idea')}>
              <Plus />
              Idea
            </button>
          </div>
        ) : (
          <div className="crumbs">
            <button onClick={() => nav('Proyecto', '', '')}>{project.title}</button>
            {path(list, current).map((i) => (
              <button key={i.id} onClick={() => open(i)}>
                › &nbsp; {i.title}
              </button>
            ))}
          </div>
        )}
        <Filter
          q={q}
          set={search}
          hint={'Buscar en ' + (ideas ? 'ideas' : current?.title || project.title)}
        />
        {!current && !ideas && (
          <>
            <Head title="Módulos" action="Configurar" click={() => show('Editar', project)} />
            <div className="card module-list">
              {modules.map(
                (m, i) =>
                  project.modules?.includes(m) && (
                    <Row
                      key={m}
                      icon={[Users, MapIcon, Store, Clock, Lightbulb, CheckCircle][i]}
                      title={m}
                      info={summary[i]}
                      onClick={() => (['Cronograma', 'Tareas'].includes(m) ? nav('Agenda', m) : nav(m, ''))}
                    />
                  ),
              )}
            </div>
          </>
        )}
        {ideas ? (
          <Seg chips values={['Todas', ...decisions]} value={filter} set={set} />
        ) : (
          <>
            <div className="line">
              <h2>{current?.title || 'Carpetas'}</h2>
              {current && (
                <button
                  className="round"
                  aria-label="Opciones de carpeta"
                  onClick={() => show('Detalle', current)}
                >
                  <MoreHorizontal />
                </button>
              )}
              <button className="link" onClick={() => create('folder')}>
                <Plus /> Carpeta
              </button>
            </div>
            <Seg
              chips
              values={['Cuadrícula', 'Lista', 'Galería', 'Tarjetas']}
              value={view}
              set={(v) => {
                pref(key, v)
                change(v)
              }}
            />
          </>
        )}
        {items.length ? (
          <Library items={items} view={ideas ? 'Tarjetas' : view} />
        ) : (
          <Empty
            icon={ideas ? Lightbulb : Folder}
            title={q ? 'Sin resultados' : ideas ? 'Guarden su primera idea' : 'Esta carpeta está vacía'}
            text={
              ideas ? 'Compartan referencias y decidan juntos.' : 'Agrega una nota, fotos o un documento.'
            }
            button={ideas ? 'Nueva idea' : 'Agregar'}
            click={() => (ideas ? create('idea') : show('Agregar'))}
          />
        )}
        {!ideas && (
          <button className="link" onClick={() => create('shortcut', { link: project.modules?.[0] })}>
            Crear acceso directo
          </button>
        )}
      </div>
      <aside className="pane desktop">
        {items[0] ? (
          <Detail item={items[0]} key={items[0].id} />
        ) : (
          <>
            <h2>{project.title}</h2>
            <p>{dateText(project.date)}</p>
            <button className="btn wide" onClick={() => show('Editar', project)}>
              Editar proyecto
            </button>
          </>
        )}
      </aside>
    </div>
  )
}
export function TaskList({ items, day, all = false }: { items: Item[]; day?: string; all?: boolean }) {
  const { save, open, busy } = useApp()
  const tasks = items
    .filter((i) => i.kind === 'task' && (all || i.date === day))
    .sort(
      (a, b) =>
        Number(a.done) - Number(b.done) ||
        (a.date || 'z').localeCompare(b.date || 'z') ||
        (a.hour || '').localeCompare(b.hour || ''),
    )
  const due = all ? [] : upcoming(items).filter((i) => i.date === day)
  if (!tasks.length && !due.length)
    return (
      <Empty
        icon={CheckCircle}
        title={all ? 'Sin tareas' : 'Nada para hoy'}
        text="Agrega una tarea con el botón +."
      />
    )
  return (
    <div className="card">
      {tasks.map((i) => (
        <div className="task" key={i.id}>
          <button
            aria-label={i.done ? 'Reabrir' : 'Completar'}
            disabled={busy}
            onClick={() => save([{ ...i, done: !i.done }], false)}
          >
            <span className={'check ' + (i.done ? 'done' : '')}>{i.done && <Check size={17} />}</span>
          </button>
          <button className="grow left" onClick={() => open(i)}>
            <strong className={i.done ? 'strike' : ''}>{i.title}</strong>
            <small>{[all && dateText(i.date), i.hour, i.person].filter(Boolean).join(' · ')}</small>
          </button>
        </div>
      ))}
      {due.map((d) => (
        <Row
          key={d.id}
          title={d.expense.title + ' · ' + d.title}
          icon={Receipt}
          gold
          info={'Vencimiento · ' + money(d.amount)}
          end={<Status value="Pendiente" />}
          onClick={() => open(d.expense)}
        />
      ))}
    </div>
  )
}
function Schedule({ items, limited = false }: { items: Item[]; limited?: boolean }) {
  const { open, create, show } = useApp()
  const events = items
    .filter((i) => i.kind === 'event')
    .sort((a, b) => (a.order || 0) - (b.order || 0) || (a.hour || '').localeCompare(b.hour || ''))
  return (
    <div className="stack">
      <Head title="Cronograma del día" action={limited ? '' : '+ Actividad'} click={() => create('event')} />
      {events.length ? (
        events.map((i) => (
          <div className="timeline" key={i.id}>
            <div>
              <b>{i.hour}</b>
              <small>{i.end}</small>
            </div>
            <div className="card">
              <Row
                title={i.title}
                info={[i.person, i.place, limited && i.notes].filter(Boolean).join(' · ')}
                end={i.end && i.hour && i.end < i.hour ? <Status value="+1 día" /> : false}
                onClick={limited ? undefined : () => open(i)}
              />
            </div>
          </div>
        ))
      ) : (
        <Empty icon={Clock} title="Sin actividades" />
      )}
      {!limited && (
        <button className="btn" onClick={() => show('Compartir')}>
          <Share />
          Compartir cronograma
        </button>
      )}
    </div>
  )
}
export function Agenda() {
  const { rows, project, list, nav, tab, open, create } = useApp()
  const now = today(project.zone),
    section = tab || 'Hoy'
  const [date, set] = useState(now),
    [filter, choose] = useState('Pendientes'),
    [all, global] = useState(false)
  const items = all ? rows : list,
    selected = section === 'Hoy' ? now : date
  const m = new Date(date.slice(0, 7) + '-01T12:00:00Z'),
    month = m.getUTCMonth()
  const cells = Array.from(
    { length: ((m.getUTCDay() + 6) % 7) + new Date(Date.UTC(m.getUTCFullYear(), month + 1, 0)).getUTCDate() },
    (_, i) => i - ((m.getUTCDay() + 6) % 7) + 1,
  )
  function move(dir: number) {
    const d = new Date(m)
    d.setUTCMonth(month + dir)
    set(d.toISOString().slice(0, 10))
  }
  const due = upcoming(items),
    tasks = items.filter((i) => i.kind === 'task')
  const upcomingRows = [
    ...due.map((d) => ({ item: d.expense, date: d.date, info: d.title + ' · ' + money(d.amount) })),
    ...tasks
      .filter((t) => !t.done && t.date)
      .map((t) => ({ item: t, date: t.date!, info: t.hour || t.person })),
  ]
    .filter((i) => i.date > selected)
    .sort((a, b) => a.date.localeCompare(b.date))
  const day = (
    <>
      <Head
        title={dateText(selected, true)}
        action="+ Tarea"
        click={() => create('task', { date: selected })}
      />
      <TaskList items={items} day={selected} />
      <Head title="Próximos días" />
      <div className="card">
        {upcomingRows.length ? (
          upcomingRows
            .slice(0, 12)
            .map(({ item, date, info }, i) => (
              <Row
                key={i}
                title={item.title}
                info={dateText(date) + ' · ' + info}
                icon={item.kind === 'expense' ? Receipt : Calendar}
                gold={item.kind === 'expense'}
                onClick={() => open(item)}
              />
            ))
        ) : (
          <p className="pad">Sin próximos pendientes.</p>
        )}
      </div>
    </>
  )
  return (
    <div className="split">
      <div className="content stack">
        <Seg
          values={['Hoy', 'Calendario', 'Tareas', 'Cronograma']}
          value={section}
          set={(v) => nav('Agenda', v)}
        />
        {section !== 'Cronograma' && <Toggle label="Todos los proyectos" value={all} set={global} />}
        {section === 'Calendario' && (
          <>
            <div className="line">
              <button className="round" aria-label="Mes anterior" onClick={() => move(-1)}>
                <ChevronLeft />
              </button>
              <h2 className="capitalize">
                {m.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' })}
              </h2>
              <button className="round" aria-label="Mes siguiente" onClick={() => move(1)}>
                <ChevronRight />
              </button>
            </div>
            <div className="calendar card">
              {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x, i) => (
                <small key={i}>{x}</small>
              ))}
              {cells.map((n) => {
                const d = date.slice(0, 8) + String(n).padStart(2, '0')
                return n < 1 ? (
                  <span key={n} />
                ) : (
                  <button key={n} onClick={() => set(d)}>
                    <span className={date === d ? 'focus-date' : ''}>{n}</span>
                    <div>
                      {tasks.some((x) => x.date === d) && <i />}
                      {due.some((x) => x.date === d) && <i className="pay" />}
                    </div>
                  </button>
                )
              })}
            </div>
            <small>
              ● Tarea &nbsp; <b className="gold-text">●</b> Vencimiento
            </small>
            <div className="mobile">{day}</div>
          </>
        )}
        {section === 'Hoy' && day}
        {section === 'Tareas' && (
          <>
            <Seg
              chips
              values={['Pendientes', 'Rafa', 'Deyi', 'Ambos', 'Sin asignar', 'Completadas']}
              value={filter}
              set={choose}
            />
            <Head title="Tareas" action="+ Tarea" click={() => create('task')} />
            <TaskList
              all
              items={items.filter((i) =>
                filter === 'Completadas'
                  ? i.done
                  : !i.done && (filter === 'Pendientes' || i.person === filter),
              )}
            />
          </>
        )}
        {section === 'Cronograma' && <Schedule items={list} />}
      </div>
      <aside className="pane desktop">
        {section === 'Calendario' ? (
          day
        ) : section === 'Cronograma' ? (
          <>
            <h2>{project.title}</h2>
            <p>{dateText(project.date, true)}</p>
          </>
        ) : (
          <Schedule items={list} />
        )}
      </aside>
    </div>
  )
}
export function SearchPanel() {
  const { rows, open } = useApp(),
    [q, search] = useState(''),
    [kind, change] = useState('')
  const found = rows.filter((i) => matches(i, q) && (!kind || kind === types[i.kind]))
  return (
    <div className="stack">
      <Filter q={q} set={search} hint="Buscar en todo el espacio" />
      <Select label="Tipo" none="Todo" value={kind} set={change} values={Object.values(types)} />
      {rows
        .filter((i) => i.kind === 'project')
        .flatMap((p) =>
          Object.entries(types).map(([k, t]) => {
            const group = found.filter((i) => i.project === p.id && i.kind === k)
            return group.length ? (
              <div key={p.id + k}>
                <h3>
                  {p.title} · {t}
                </h3>
                <div className="card">
                  {group.map((i) => (
                    <Row
                      key={i.id}
                      title={i.title}
                      info={path(rows, i)
                        .slice(0, -1)
                        .map((v) => v.title)
                        .join(' / ')}
                      onClick={() => open(i)}
                    />
                  ))}
                </div>
              </div>
            ) : null
          }),
        )}
      {!found.length && <Empty icon={Search} title="Sin resultados" />}
    </div>
  )
}
export function Shared() {
  const { s, rows, error } = useApp()
  const [q, search] = useState('')
  return (
    <main className="shared content stack">
      <div className="line">
        <h1>Compartido contigo</h1>
        <button className="link" onClick={() => signOut(auth)}>
          Salir
        </button>
      </div>
      <Update />
      {error && <div className="error">{error}</div>}
      <Filter q={q} set={search} />
      <small>{s.me?.comment ? 'Puedes comentar' : 'Solo lectura'}</small>
      {s.me?.scope === 'schedule' && !s.me.comment ? (
        <Schedule items={rows.filter((i) => matches(i, q))} limited />
      ) : (
        rows
          .filter((i) => i.kind !== 'guest' && matches(i, q))
          .map((i) => (
            <div className="card pad" key={i.id}>
              {i.kind === 'plan' && (
                <PlanView plan={i} guests={rows.filter((g) => g.kind === 'guest')} names={!!s.me?.names} />
              )}
              <Detail item={i} limited />
            </div>
          ))
      )}
      {!rows.length && <Empty title="Sin elementos compartidos" />}
    </main>
  )
}
