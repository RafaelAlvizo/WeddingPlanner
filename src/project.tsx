import { lazy, Suspense, useState } from 'react'
import { signOut } from 'firebase/auth'
import {
  Folder,
  FolderPlus,
  Settings,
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
const PlanView = lazy(() => import('./plan').then((m) => ({ default: m.PlanView })))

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
  const [view, change] = useState(pref(key) || 'Lista'),
    [q, search] = useState(''),
    [filter, set] = useState('Todas'),
    [tools, options] = useState(false),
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
        {people && !!guests.length && (
          <div className="guest-filters">
            <Seg
              chips
              values={['Todas', 'Confirmado', 'Por confirmar', 'Sin asiento', 'No asistirá']}
              value={filter}
              set={set}
            />
            <small>
              {confirmed} confirmados · {unseated.length} sin asiento
            </small>
          </div>
        )}
        {(people ? guests.length : vendors.length) > 0 && (
          <Filter q={q} set={search} hint={people ? 'Buscar invitado' : 'Buscar proveedor'} />
        )}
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
            title={
              q || filter !== 'Todas'
                ? 'Sin coincidencias'
                : people
                  ? 'Aún no hay invitados'
                  : 'Aún no hay proveedores'
            }
            text={
              q || filter !== 'Todas'
                ? 'Prueba con otro filtro.'
                : people
                  ? 'Agrega una persona o una familia.'
                  : 'Guarda un contacto y vincula sus gastos.'
            }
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
  const hasProjectTools = ['Invitados', 'Plano', 'Ideas', 'Proveedores'].some((m) =>
    project.modules?.includes(m),
  )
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
          current && (
            <div className="crumbs">
              <button onClick={() => nav('Proyecto', '', '')}>{project.title}</button>
              {path(list, current)
                .slice(0, -1)
                .map((i) => (
                  <button key={i.id} onClick={() => open(i)}>
                    › &nbsp;{i.title}
                  </button>
                ))}
            </div>
          )
        )}
        {!current && !ideas && (
          <>
            {hasProjectTools && (
              <nav className="project-links" aria-label="Organizar proyecto">
                {modules.map((m, i) => {
                  const I = [Users, MapIcon, Store, Clock, Lightbulb, CheckCircle][i]
                  return (
                    !['Cronograma', 'Tareas'].includes(m) &&
                    project.modules?.includes(m) && (
                      <button key={m} onClick={() => nav(m, '')}>
                        <span>
                          <I size={23} />
                        </span>
                        {m}
                      </button>
                    )
                  )
                })}
              </nav>
            )}
          </>
        )}
        {ideas ? (
          <>
            <Filter q={q} set={search} hint="Buscar en ideas" />
            <Seg chips values={['Todas', ...decisions]} value={filter} set={set} />
          </>
        ) : (
          <>
            <div className="line library-header">
              <h2 className="grow">{current?.title || 'Notas y archivos'}</h2>
              <button className="round" aria-label="Nueva carpeta" onClick={() => create('folder')}>
                <FolderPlus />
              </button>
              <button
                className="round"
                aria-label="Opciones de carpeta"
                aria-expanded={tools}
                onClick={() => options(!tools)}
              >
                <MoreHorizontal />
              </button>
            </div>
            {tools && (
              <div className="stack">
                <Filter q={q} set={search} hint={'Buscar en ' + (current?.title || project.title)} />
                <Seg
                  chips
                  values={['Lista', 'Cuadrícula', 'Galería', 'Tarjetas']}
                  value={view}
                  set={(v) => {
                    pref(key, v)
                    change(v)
                  }}
                />
                <div className="line wrap">
                  {current && (
                    <button className="link" onClick={() => show('Detalle', current)}>
                      Editar carpeta
                    </button>
                  )}
                  {!!project.modules?.length && (
                    <button
                      className="link"
                      onClick={() => create('shortcut', { link: project.modules?.[0] })}
                    >
                      Crear acceso directo
                    </button>
                  )}
                </div>
              </div>
            )}
            {!tools && q && (
              <button className="link" onClick={() => search('')}>
                Quitar filtro · {q}
              </button>
            )}
          </>
        )}
        {items.length ? (
          <Library items={items} view={ideas ? 'Tarjetas' : view} />
        ) : (
          <Empty
            icon={ideas ? Lightbulb : Folder}
            title={q ? 'Sin resultados' : ideas ? 'Guarden su primera idea' : 'Todavía no hay archivos'}
            button={q || ideas ? undefined : 'Agregar nota o archivo'}
            click={() => show('Agregar')}
          />
        )}
        {!ideas && !current && (
          <button className="link configure-project" onClick={() => show('Editar', project)}>
            <Settings size={17} />
            Configurar proyecto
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
      <p className="empty-line">{all ? 'Sin tareas en esta lista.' : 'No hay pendientes para este día.'}</p>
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
    tabs = ['Hoy', 'Calendario', ...['Tareas', 'Cronograma'].filter((m) => project.modules?.includes(m))],
    section = tabs.includes(tab) ? tab : 'Hoy'
  const [date, set] = useState(now),
    [filter, choose] = useState('Pendientes'),
    [all, global] = useState(false)
  const items = all ? rows : list.filter((i) => i.kind !== 'task' || project.modules?.includes('Tareas')),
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
  const dated = [
    ...due.map((d) => ({ item: d.expense, date: d.date, info: d.title + ' · ' + money(d.amount) })),
    ...tasks
      .filter((t) => !t.done && t.date)
      .map((t) => ({ item: t, date: t.date!, info: t.hour || t.person })),
  ].sort((a, b) => a.date.localeCompare(b.date))
  const overdue = dated.filter((i) => i.date < now)
  const upcomingRows = dated.filter((i) => i.date > selected)
  const day = (
    <>
      <Head
        title={dateText(selected, true)}
        action={project.modules?.includes('Tareas') ? '+ Tarea' : ''}
        click={() => create('task', { date: selected })}
      />
      <TaskList items={items} day={selected} />
      {upcomingRows.length > 0 && (
        <>
          <Head title="Próximos días" />
          <div className="ledger">
            {upcomingRows.slice(0, 12).map(({ item, date, info }, i) => (
              <Row
                key={i}
                title={item.title}
                info={[dateText(date), info].filter(Boolean).join(' · ')}
                icon={item.kind === 'expense' ? Receipt : Calendar}
                gold={item.kind === 'expense'}
                onClick={() => open(item)}
              />
            ))}
          </div>
        </>
      )}
    </>
  )
  return (
    <div className="split">
      <div className="content agenda stack">
        <Seg values={tabs} value={section} set={(v) => nav('Agenda', v)} />
        {rows.filter((i) => i.kind === 'project').length > 1 && section !== 'Cronograma' && (
          <Toggle label="Todos los proyectos" value={all} set={global} />
        )}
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
        {section === 'Hoy' && (
          <>
            {!!overdue.length && (
              <details className="fold">
                <summary className="danger">
                  {overdue.length === 1 ? '1 pendiente vencido' : overdue.length + ' pendientes vencidos'}
                </summary>
                <div className="ledger">
                  {overdue.map(({ item, date, info }, i) => (
                    <Row
                      key={i}
                      title={item.title}
                      info={[dateText(date), info].filter(Boolean).join(' · ')}
                      icon={item.kind === 'expense' ? Receipt : Calendar}
                      onClick={() => open(item)}
                    />
                  ))}
                </div>
              </details>
            )}
            {day}
          </>
        )}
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
        ) : project.modules?.includes('Cronograma') ? (
          <Schedule items={list} />
        ) : (
          <Update />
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
                <Suspense fallback={<p role="status">Abriendo el plano…</p>}>
                  <PlanView plan={i} guests={rows.filter((g) => g.kind === 'guest')} names={!!s.me?.names} />
                </Suspense>
              )}
              <Detail item={i} limited />
            </div>
          ))
      )}
      {!rows.length && <Empty title="Sin elementos compartidos" />}
    </main>
  )
}
