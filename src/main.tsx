import { lazy, Suspense, useEffect, useState, useRef, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth'
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  Heart,
  ChevronDown,
  Search,
  Plus,
  Settings,
  House,
  Wallet,
  Folder,
  Calendar,
  Bell,
  ChevronRight,
  ChevronLeft,
  SquarePen,
  Users,
  Map,
  Store,
  Clock,
  Lightbulb,
  CheckCircle,
  Camera,
  Receipt,
  ArrowRightLeft,
  PiggyBank,
  FileText,
  Image,
  Target,
} from 'lucide-react'
import { api, auth, demo, message, pref } from './client'
import { AppContext, Head, Row, Sheet, useApp, useAsset, Update, type Context, type Modal } from './ui'
import {
  live,
  blank,
  uid,
  types,
  balances,
  statement,
  setStage,
  stageOf,
  upcoming,
  today,
  stamp,
  money,
  dateText,
  getPlan,
  type Kind,
  type Space,
  type Item,
} from './domain'
import { Editor, Detail } from './records'
import { Finance, MoneyModal, Rings, freeLabel } from './finance'
import { Agenda, Project, Shared, SearchPanel, Library } from './project'
import { Profile } from './profile'
const IdeaEditor = lazy(() => import('./ideas').then((m) => ({ default: m.IdeaEditor })))
const Planner = lazy(() => import('./plan').then((m) => ({ default: m.Planner })))
import './style.css'
import './planner.css'
import '@fontsource-variable/inter'
import '@fontsource-variable/playfair-display'

function Brand() {
  return (
    <span className="brand">
      Rafa<span>&amp;</span>Deyi
    </span>
  )
}
const errors: Record<string, string> = {
  'auth/invalid-email': 'Revisa el correo.',
  'auth/user-not-found': 'Revisa tu correo y contraseña.',
  'auth/invalid-credential': 'Revisa tu correo y contraseña.',
  'auth/wrong-password': 'Revisa tu correo y contraseña.',
  'auth/weak-password': 'Usa al menos seis caracteres.',
  'auth/email-already-in-use': 'Este correo ya está registrado. Inicia sesión.',
  'auth/network-request-failed': 'Sin conexión. Vuelve a intentar.',
  'auth/too-many-requests': 'Espera unos minutos antes de reintentar.',
}
// El alta de Firebase inicia la sesión antes de guardar el nombre de la persona.
let registration: Promise<void> | undefined
async function register(email: string, password: string, name: string) {
  const { user } = await createUserWithEmailAndPassword(auth, email, password)
  await updateProfile(user, { displayName: name })
  await user.getIdToken(true)
}
function Auth({
  user,
  access,
  onLoad,
}: {
  user: User | null
  access: string
  onLoad: (code?: string) => Promise<void>
}) {
  const [mode, set] = useState('Entrar'),
    [email, mail] = useState(''),
    [name, rename] = useState(''),
    [password, pass] = useState(''),
    [code, key] = useState(''),
    [visible, toggle] = useState(false),
    [busy, wait] = useState(false),
    [notice, say] = useState('')
  const create = mode === 'Crear cuenta',
    reset = mode === 'Recuperar contraseña'
  function switchTo(m: string) {
    set(m)
    say('')
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    wait(true)
    say('')
    try {
      if (user) {
        await onLoad(code)
      } else if (create) {
        registration = register(email.trim(), password, name.trim())
        await registration
      } else if (reset) {
        await sendPasswordResetEmail(auth, email.trim())
        say('Si la cuenta existe, recibirás las instrucciones en tu correo.')
      } else await signInWithEmailAndPassword(auth, email.trim(), password)
    } catch (err) {
      say(
        errors[(err as { code: string }).code] ||
          'No se pudo completar. Comprueba la conexión y vuelve a intentar.',
      )
    } finally {
      registration = undefined
      wait(false)
    }
  }
  return (
    <main className="login">
      <div className="login-photo">
        <div>
          <Brand />
        </div>
      </div>
      <div className="login-side">
        <form onSubmit={submit} className="stack">
          <h2>{user ? (access === 'setup' ? 'Abre tu espacio' : 'Tu acceso') : mode}</h2>
          {user ? (
            <>
              {access === 'setup' ? (
                <label>
                  Código de apertura
                  <input
                    required
                    autoComplete="off"
                    value={code}
                    onChange={(e) => key(e.target.value.trim())}
                  />
                  <small>Solo se necesita la primera vez.</small>
                </label>
              ) : (
                <p>{access || 'Conectando…'}</p>
              )}
            </>
          ) : (
            <>
              {create && (
                <label>
                  Tu nombre
                  <input
                    required
                    placeholder="Cómo te llamas"
                    autoComplete="name"
                    maxLength={60}
                    value={name}
                    onChange={(e) => rename(e.target.value)}
                  />
                </label>
              )}
              <label>
                Correo
                <span className="input-icon">
                  <input
                    required
                    type="email"
                    value={email}
                    placeholder="tu correo"
                    autoComplete="email"
                    onChange={(e) => mail(e.target.value)}
                  />
                  <Mail />
                </span>
              </label>
              {!reset && (
                <label>
                  Contraseña
                  <span className="input-icon">
                    <input
                      required
                      minLength={6}
                      type={visible ? 'text' : 'password'}
                      placeholder="••••••••"
                      value={password}
                      autoComplete={create ? 'new-password' : 'current-password'}
                      onChange={(e) => pass(e.target.value)}
                    />
                    <button
                      type="button"
                      aria-label="Mostrar u ocultar contraseña"
                      onClick={() => toggle(!visible)}
                    >
                      {visible ? <EyeOff /> : <Eye />}
                    </button>
                  </span>
                </label>
              )}
            </>
          )}
          {notice && (
            <div role="status" className="notice">
              {notice}
            </div>
          )}
          <button disabled={busy || (!!user && !access)} className="primary">
            {busy || (user && !access)
              ? 'Un momento…'
              : user
                ? access === 'setup'
                  ? 'Crear espacio'
                  : 'Volver a intentar'
                : create
                  ? 'Crear cuenta'
                  : reset
                    ? 'Enviar enlace'
                    : 'Entrar con mi cuenta'}
          </button>
          {user ? (
            <button type="button" className="link" onClick={() => signOut(auth)}>
              Cerrar sesión
            </button>
          ) : (
            <div className="line">
              <button
                type="button"
                className="link"
                onClick={() => switchTo(create || reset ? 'Entrar' : 'Crear cuenta')}
              >
                {create || reset ? 'Volver a entrar' : 'Crear cuenta'}
              </button>
              {!reset && !create && (
                <button type="button" className="link" onClick={() => switchTo('Recuperar contraseña')}>
                  ¿Olvidaste tu contraseña?
                </button>
              )}
            </div>
          )}
          <div className="privacy">
            <Lock size={16} />
            <small>
              {create
                ? 'Si recibiste una invitación, usa ese mismo correo para acceder.'
                : 'Espacio privado · Acceso por invitación'}
            </small>
          </div>
          {demo && <small>Entorno de pruebas local</small>}
        </form>
      </div>
    </main>
  )
}
const mainPages = ['Inicio', 'Finanzas', 'Proyecto', 'Agenda']
const icons = [House, Wallet, Folder, Calendar]
const moduleIcons = [Users, Map, Store, Lightbulb]
function ProjectButton() {
  const { project, show } = useApp()
  return (
    <button className="project-btn" onClick={() => show('Proyectos')}>
      <Heart size={16} />
      <span>{project.title}</span>
      <ChevronDown size={16} />
    </button>
  )
}
function UserButton() {
  const { show } = useApp()
  return (
    <button className="avatar" aria-label="Perfil" onClick={() => show('Perfil')}>
      {(auth.currentUser?.displayName || auth.currentUser?.email || 'R')[0].toUpperCase()}
    </button>
  )
}
function MobileTools() {
  const { show, page, tab } = useApp()
  const localSearch =
    ['Ideas', 'Invitados', 'Proveedores'].includes(page) || (page === 'Agenda' && tab === 'Tareas')
  return (
    <div className="line tools">
      {!localSearch && (
        <button className="round" aria-label="Buscar" onClick={() => show('Buscar')}>
          <Search />
        </button>
      )}
      <UserButton />
    </div>
  )
}

function Sidebar() {
  const { nav, show, page, project, list, folder } = useApp()
  function folders(parent = ''): React.ReactNode {
    return list
      .filter((x) => x.kind === 'folder' && (x.parent || '') === parent)
      .map((x) => (
        <div className="tree" key={x.id}>
          <button onClick={() => nav('Proyecto', '', x.id)} className={folder === x.id ? 'current' : ''}>
            <Folder />
            {x.title}
          </button>
          {folders(x.id)}
        </div>
      ))
  }
  return (
    <aside className="sidebar">
      <button className="logo" onClick={() => nav('Inicio')}>
        <Brand />
      </button>
      <ProjectButton />
      <div className="navlist">
        {mainPages.map((p, i) => {
          const I = icons[i]
          return (
            <button className={p === page ? 'current' : ''} onClick={() => nav(p)} key={p}>
              <I />
              {p}
            </button>
          )
        })}
      </div>
      <div className="folders">
        {project.modules?.some((m) => !['Cronograma', 'Tareas'].includes(m)) && <small>ORGANIZAR</small>}
        {['Invitados', 'Plano', 'Proveedores', 'Ideas'].map((p, i) => {
          const I = moduleIcons[i]
          return (
            project.modules?.includes(p) && (
              <button className={page === p ? 'current' : ''} key={p} onClick={() => nav(p, '')}>
                <I />
                {p}
              </button>
            )
          )
        })}
        {list.some((i) => i.kind === 'folder') && (
          <>
            <small>CARPETAS</small>
            {folders()}
          </>
        )}
      </div>
      <div className="profile-btn">
        <UserButton />
        <button className="grow left" onClick={() => show('Perfil')}>
          <strong>{auth.currentUser?.displayName || 'Mi cuenta'}</strong>
          <small>Perfil y ajustes</small>
        </button>
        <button className="round" aria-label="Ajustes" onClick={() => show('Ajustes')}>
          <Settings />
        </button>
      </div>
    </aside>
  )
}
function Home() {
  const { project, nav, show, list, rows, s, open, create, save, busy } = useApp()
  const cover = useAsset(project.files?.[0], false)
  const day = today(project.zone)
  const days = project.date ? Math.round((Date.parse(project.date) - Date.parse(day)) / 86400000) : 0
  const countdown =
    days === 0
      ? '¡Es hoy!'
      : days === 1
        ? 'Falta un día'
        : days === -1
          ? 'Fue ayer'
          : days > 0
            ? 'Faltan ' + days + ' días'
            : 'Hace ' + -days + ' días'
  const balance = balances(rows)
  const has = rows.some((i) => ['saving', 'payment', 'opening'].includes(i.kind) && !i.draft)
  const enabled = (m: string) => project.modules?.includes(m)
  const guests = list.filter((i) => i.kind === 'guest')
  const plan = getPlan(list, project)
  const tasks = enabled('Tareas') ? list.filter((i) => i.kind === 'task') : []
  const pending = tasks.filter((t) => !t.done)
  const ideas = list.filter((i) => i.kind === 'idea').sort((a, b) => b.time - a.time)
  const due = upcoming(list)[0]
  const unscheduled = due
    ? undefined
    : list.find((i) => i.kind === 'expense' && !i.draft && (statement(list, i).remaining || 0) > 0)
  const entries = [
    ...pending
      .filter((t) => t.date)
      .map((item) => ({
        item,
        date: item.date!,
        detail: [item.hour, item.person !== 'Sin asignar' && item.person].filter(Boolean).join(' · '),
        amount: 0,
      })),
    ...(due ? [{ item: due.expense, date: due.date, detail: due.title, amount: due.amount }] : []),
  ].sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount)
  const upcomingItems = entries.slice(0, 3)
  if (due && !upcomingItems.some((e) => e.amount)) upcomingItems.push(entries.find((e) => e.amount)!)
  if (unscheduled)
    upcomingItems.push({
      item: unscheduled,
      date: '',
      amount: statement(list, unscheduled).remaining!,
      detail: 'Sin fecha',
    })
  const undated = pending
    .filter((i) => !i.date)
    .sort((a, b) => Number(b.status === 'En curso') - Number(a.status === 'En curso') || b.time - a.time)
  for (const item of undated.slice(0, Math.max(0, 3 - upcomingItems.length))) {
    upcomingItems.push({
      item,
      date: '',
      amount: 0,
      detail: item.person && item.person !== 'Sin asignar' ? item.person : '',
    })
  }
  const visible = project.modules?.some((m) => ['Invitados', 'Plano', 'Ideas', 'Tareas'].includes(m))
  return (
    <div className="split">
      <div className="content home">
        <div
          className="hero"
          style={{
            backgroundImage:
              'linear-gradient(0deg,rgba(12,24,18,.82),rgba(20,28,21,.06) 72%,rgba(12,24,18,.32)),url("' +
              (cover || '/portada.webp') +
              '")',
            backgroundPosition: 'center ' + (project.position ?? 37) + '%',
          }}
        >
          <div className="line mobile">
            <ProjectButton />
            <MobileTools />
          </div>
          <div className="line cover-caption">
            <div>
              <Brand />
              <button className="event-date" onClick={() => show('Editar', project)}>
                {project.date ? (
                  <>
                    <b>{countdown}</b>
                    <span>·</span>
                    {dateText(project.date, true)}
                  </>
                ) : (
                  <>
                    <Calendar size={16} />
                    Agregar fecha
                  </>
                )}
              </button>
            </div>
            <button className="round" aria-label="Cambiar portada" onClick={() => show('Portada', project)}>
              <Camera size={18} />
            </button>
          </div>
        </div>
        <div className="balance-cover">
          <button
            className={'balance-link' + (money(balance.total).length > 10 ? ' long-amount' : '')}
            onClick={() => nav('Finanzas', 'Ahorros')}
          >
            <span>
              Nuestro ahorro <ChevronRight size={16} />
            </span>
            <b className="amount">{money(balance.total)}</b>
            {has && balance.total !== balance.free && <small>{freeLabel(balance.free)}</small>}
          </button>
          <Rings />
          <div className="balance-links">
            <button onClick={() => create(has ? 'saving' : 'opening')}>
              <Plus />
              {has ? 'Aportar' : 'Registrar saldo inicial'}
            </button>
            <button onClick={() => create('expense')}>
              <Receipt />
              Gasto
            </button>
            {has && (
              <button onClick={() => nav('Finanzas', 'Metas')}>
                <Target />
                Metas
              </button>
            )}
          </div>
        </div>
        <div className="home-sections">
          <section>
            <Head title="Lo que sigue" action="Ver agenda" click={() => nav('Agenda', 'Hoy')} />
            {upcomingItems.length ? (
              <div className="ledger">
                {upcomingItems.map(({ item, date, detail, amount }) => (
                  <div key={item.id} className="line pending-row">
                    {amount ? (
                      <span className="due-icon">
                        <Receipt />
                      </span>
                    ) : (
                      <button
                        className="round finish"
                        aria-label={'Completar ' + item.title}
                        disabled={busy}
                        onClick={() => save([setStage(item, 'Hecha')], false)}
                      >
                        <i className="check" />
                      </button>
                    )}
                    <button className="line grow" onClick={() => open(item)}>
                      <span className="grow">
                        <strong>{item.title}</strong>
                        <small className={date && date < day ? 'danger' : ''}>
                          {!date
                            ? amount
                              ? 'Por pagar'
                              : stageOf(item)
                            : date === day
                              ? 'Hoy'
                              : (date < day ? 'Vencido · ' : '') + dateText(date)}
                          {detail && ' · ' + detail}
                        </small>
                      </span>
                      {!!amount && <b>{money(amount)}</b>}
                      <ChevronRight size={16} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-line">
                <p>Todo al día.</p>
                {enabled('Tareas') && (
                  <button className="link" onClick={() => create('task')}>
                    + Tarea
                  </button>
                )}
              </div>
            )}
          </section>
          <section>
            <Head title={project.title} action="Ver proyecto" click={() => nav('Proyecto', '', '')} />
            <div className="ledger highlights">
              {enabled('Invitados') && (
                <Row
                  icon={Users}
                  title="Invitados"
                  info={
                    guests.length
                      ? guests.filter((i) => i.status === 'Confirmado').length +
                        ' de ' +
                        guests.length +
                        ' confirmados'
                      : 'Crear lista'
                  }
                  onClick={() => nav('Invitados')}
                />
              )}
              {enabled('Plano') && (
                <Row
                  icon={Map}
                  title="Plano de mesas"
                  info={plan?.title || 'Organizar lugares'}
                  onClick={() => nav('Plano', '')}
                />
              )}
              {enabled('Ideas') && (
                <Row
                  icon={Lightbulb}
                  title="Ideas"
                  info={ideas[0]?.title || 'Guardar inspiración'}
                  onClick={() => nav('Ideas')}
                />
              )}
              {enabled('Tareas') && (
                <Row
                  icon={CheckCircle}
                  title="Tareas"
                  info={
                    tasks.length
                      ? tasks.length - pending.length + ' de ' + tasks.length + ' completas'
                      : 'Crear lista'
                  }
                  onClick={() => nav('Agenda', 'Tareas')}
                />
              )}
              {!visible && (
                <Row icon={Folder} title="Notas y archivos" onClick={() => nav('Proyecto', '', '')} />
              )}
            </div>
          </section>
        </div>
        <Update />
      </div>
      <aside className="pane desktop">
        <Head title="Actividad" action="Ver todo" click={() => show('Historial')} />
        {s.history.slice(0, 6).map((h, i) => {
          const item = rows.find((v) => v.id === h.id)
          return (
            <Row
              key={i}
              onClick={item ? () => open(item) : undefined}
              title={h.by + ' ' + h.action + ' ' + h.title}
              info={stamp(h.at)}
              end={false}
            >
              <span className="initial">{h.by[0]}</span>
            </Row>
          )
        })}
        {enabled('Ideas') && ideas.some((i) => i.files?.length) && (
          <>
            <Head title="Inspiración" />
            <Library items={ideas.filter((i) => i.files?.length).slice(0, 4)} view="Galería" />
          </>
        )}
      </aside>
    </div>
  )
}

const choices: [Kind, string, typeof Plus, string?][] = [
  ['saving', 'Ahorro', PiggyBank],
  ['expense', 'Gasto o pago', Receipt],
  ['goal', 'Meta', Target],
  ['transfer', 'Transferencia', ArrowRightLeft],
  ['task', 'Tarea', CheckCircle, 'Tareas'],
  ['event', 'Actividad', Clock, 'Cronograma'],
  ['note', 'Nota', FileText],
  ['file', 'Fotos o archivo', Image],
  ['idea', 'Idea', Lightbulb, 'Ideas'],
  ['folder', 'Carpeta', Folder],
  ['guest', 'Invitado', Users, 'Invitados'],
  ['vendor', 'Proveedor', Store, 'Proveedores'],
]
function QuickAdd() {
  const { project, create, page, folder, list } = useApp()
  const priority: Record<string, Kind[]> = {
    Inicio: ['saving', 'expense', 'task', 'note', 'idea', 'guest'],
    Proyecto: ['note', 'file', 'folder', 'idea', 'guest', 'vendor'],
    Finanzas: ['saving', 'expense', 'goal', 'transfer'],
    Agenda: ['task', 'event', 'expense', 'note'],
    Proveedores: ['vendor', 'expense', 'task'],
    Invitados: ['guest', 'task'],
    Ideas: ['idea', 'file', 'note'],
  }
  const first = priority[page] || priority.Inicio
  const allowed = choices.filter((c) => !c[3] || project.modules?.includes(c[3]))
  function group(main: boolean) {
    return (
      <div className="quick">
        {allowed
          .filter((c) => first.includes(c[0]) === main)
          .sort((a, b) => first.indexOf(a[0]) - first.indexOf(b[0]))
          .map(([k, label, I]) => (
            <button key={k} onClick={() => create(k)}>
              <I />
              {label}
            </button>
          ))}
      </div>
    )
  }
  return (
    <>
      <p className="caption-context">
        {[project.title, page === 'Proyecto' && list.find((i) => i.id === folder)?.title]
          .filter(Boolean)
          .join(' / ')}
      </p>
      {group(true)}
      <details className="fold">
        <summary>Más opciones</summary>
        {group(false)}
      </details>
    </>
  )
}
function Dialogs() {
  const { modal, show, create, back, project, nav, target, error, busy, rows } = useApp()
  if (!modal) return null
  const close = () => {
    if (!busy) show('')
  }
  const title =
    modal === 'Editar' && target
      ? target.rev
        ? 'Editar ' + types[target.kind].toLowerCase()
        : target.kind === 'expense'
          ? 'Nuevo gasto'
          : target.kind === 'saving' && target.goal
            ? 'Aportar a la meta'
            : target.kind === 'goal'
              ? 'Nueva meta'
              : types[target.kind]
      : modal === 'Detalle' && target
        ? types[target.kind]
        : modal
  return (
    <Sheet title={title} close={close} back={back}>
      {error && modal !== 'Editar' && (
        <div role="alert" className="error">
          {error}
        </div>
      )}
      {modal === 'Agregar' ? (
        <QuickAdd />
      ) : modal === 'Proyectos' ? (
        <div className="stack">
          {rows
            .filter((x) => x.kind === 'project')
            .map((x) => (
              <div key={x.id} className="line">
                <button className="btn grow" onClick={() => nav('Inicio', '', '', x.id)}>
                  {x.title}
                  {x.archived ? ' · Archivado' : x.id === project.id ? ' · Actual' : ''}
                </button>
                <button className="round" aria-label={'Editar ' + x.title} onClick={() => show('Editar', x)}>
                  <Settings />
                </button>
              </div>
            ))}
          <button
            className="primary"
            onClick={() => create('project', { modules: [], zone: 'America/Mazatlan' })}
          >
            Crear proyecto
          </button>
        </div>
      ) : modal === 'Editar' && target ? (
        <Editor key={target.id} item={target} />
      ) : modal === 'Detalle' && target ? (
        <Detail item={rows.find((i) => i.id === target.id) || target} />
      ) : modal === 'Buscar' ? (
        <SearchPanel />
      ) : ['Movimientos', 'Distribuir ahorro', 'Proyección'].includes(modal) ? (
        <MoneyModal />
      ) : (
        <Profile />
      )}
    </Sheet>
  )
}
function Workspace({ initial }: { initial: Space }) {
  const [s, set] = useState(initial),
    [pid, choose] = useState(pref('project')),
    [page, goto] = useState('Inicio'),
    [folder, locate] = useState(''),
    [tabs, select] = useState<Record<string, string>>({}),
    [writing, write] = useState<{ item: Item; sequence: string[]; scroll: number }>(),
    [sheets, stack] = useState<{ modal: Modal; target?: Item }[]>([]),
    [busy, wait] = useState(false),
    [error, fail] = useState(''),
    [toast, tip] = useState(''),
    [updated, time] = useState(new Date()),
    [theme, changeTheme] = useState(pref('theme') || 'Sistema')
  const { modal, target } = sheets.at(-1) || { modal: '' as Modal, target: undefined }
  const pending = useRef(false),
    retry = useRef({ body: '', op: '' }),
    positions = useRef<Record<string, number>>({})
  const rows = live(s),
    project =
      rows.find((p) => p.id === pid && p.kind === 'project') ||
      rows.find((p) => p.kind === 'project') ||
      blank('project', '')
  const list = rows.filter((i) => i.project === project.id && i.kind !== 'project')
  const tab = tabs[page] || (page === 'Agenda' && project.modules?.includes('Tareas') ? 'Tareas' : '')
  const ideaBack = useRef<(() => void) | null>(null)
  function writeIdea(item: Item, sequence?: string[]) {
    fail('')
    stack([])
    tip('')
    const ids =
      sequence ||
      rows
        .filter((v) => v.kind === 'idea' && v.project === item.project)
        .sort((a, b) => b.time - a.time)
        .map((v) => v.id)
    write({ item, sequence: ids.includes(item.id) ? ids : [item.id, ...ids], scroll: window.scrollY })
    window.scrollTo(0, 0)
  }
  function leaveIdea(next?: string) {
    const other = rows.find((v) => v.kind === 'idea' && v.id === next)
    if (writing && other) {
      write({ ...writing, item: other })
      window.scrollTo(0, 0)
      return
    }
    fail('')
    write(undefined)
    requestAnimationFrame(() => window.scrollTo(0, writing?.scroll || 0))
  }
  function show(m: Modal, item?: Item) {
    if (item?.kind === 'idea' && (m === 'Editar' || m === 'Detalle')) return writeIdea(item)
    fail('')
    stack((prev) => {
      if (!m) return []
      const index = prev.findIndex((entry) => entry.modal === m && entry.target?.id === item?.id)
      return [...(index >= 0 ? prev.slice(0, index) : prev), { modal: m, target: item }]
    })
  }
  function back() {
    if (pending.current) return
    fail('')
    stack((prev) => prev.slice(0, -1))
  }
  function nav(p: string, t?: string, f?: string, id?: string) {
    if (
      document.querySelector('.planner[data-unsaved=yes]') &&
      !document.querySelector('dialog[open]') &&
      !confirm('Hay cambios del plano sin guardar. ¿Salir y perderlos?')
    )
      return
    const positionKey = (section: string, part: string, dir: string) => [section, part, dir].join('/')
    const previous = positionKey(page, tab, folder)
    const next = positionKey(p, t ?? tabs[p] ?? '', f ?? folder)
    positions.current[previous] = window.scrollY
    if (id) {
      choose(id)
      pref('project', id)
    }
    if (f != null) locate(f)
    if (t != null) select((old) => ({ ...old, [p]: t }))
    tip('')
    goto(p)
    show('')
    requestAnimationFrame(() =>
      window.scrollTo(0, previous === next || id ? 0 : positions.current[next] || 0),
    )
  }
  function open(i: Item) {
    if (i.kind === 'shortcut') {
      const mod = i.link!
      return nav(['Tareas', 'Cronograma'].includes(mod) ? 'Agenda' : mod, mod, '', i.project)
    }
    if (i.kind === 'folder') return nav('Proyecto', '', i.id, i.project)
    if (i.kind === 'plan') return nav('Plano', i.id, '', i.project)
    if (i.kind === 'project') return nav('Inicio', '', '', i.id)
    show('Detalle', i)
  }
  function create(kind: Kind, extra: Partial<Item> = {}) {
    const defaults: Partial<Item> = {
      parent:
        page === 'Proyecto' && ['file', 'note', 'idea', 'folder', 'shortcut'].includes(kind) ? folder : '',
      person: pref('fund') || 'Rafa',
    }
    if (kind === 'guest') Object.assign(defaults, { status: 'Por confirmar', person: '' })
    if (kind === 'idea') defaults.status = 'Idea'
    if (kind === 'task' || kind === 'event') defaults.person = 'Sin asignar'
    if (kind === 'task' && page === 'Inicio') defaults.date = today(project.zone)
    if (kind === 'rate') defaults.status = 'Confirmados'
    if (kind === 'guest' && page === 'Invitados' && project.guestLists?.some((g) => g.id === tab))
      defaults.guestList = tab
    const next = blank(kind, project.id, { ...defaults, ...extra })
    if (kind === 'idea') {
      if (page !== 'Ideas' && !(page === 'Proyecto' && folder)) nav('Ideas', '')
      return writeIdea(next)
    }
    show('Editar', next)
  }
  function add() {
    if (page === 'Ideas') return create('idea')
    if (page === 'Invitados') return create('guest')
    if (page === 'Agenda' && tab === 'Tareas') {
      document.querySelector<HTMLInputElement>('#quick-task')?.focus()
      return
    }
    show('Agregar')
  }
  const run: Context['run'] = async (body, close = true, receive) => {
    if (pending.current) return false
    pending.current = true
    wait(true)
    fail('')
    const json = JSON.stringify(body)
    if (retry.current.body !== json) retry.current = { body: json, op: uid() }
    try {
      const data = await api({ op: retry.current.op, ...body })
      if (!data.items) throw Error('Vuelve a iniciar sesión.')
      set(data)
      receive?.(data)
      time(new Date())
      retry.current = { body: '', op: '' }
      if (close) {
        const origin = sheets.at(-2)
        if (body.action === 'save' && modal === 'Editar' && origin?.modal === 'Detalle')
          stack((prev) => prev.slice(0, -1))
        else show('')
      }
      if (body.action !== 'read' && close && page !== 'Plano') tip('Guardado')
      return true
    } catch (e) {
      fail(message(e))
      if (message(e).startsWith('No tienes acceso')) await signOut(auth)
      return false
    } finally {
      pending.current = false
      wait(false)
    }
  }
  const save: Context['save'] = (items, close = true, op) =>
    run({ action: 'save', items, ...(op ? { op } : {}) }, close)
  const refresh = async () => {
    await run({ action: 'read' }, false)
  }
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('item')
    if (id !== null) {
      const x = rows.find((v) => v.id === id)
      if (x) open(x)
      else nav('Agenda')
      history.replaceState(null, '', '/')
    }
    const reload = () => {
      if (!document.hidden && !ideaBack.current) void refresh()
    }
    document.addEventListener('visibilitychange', reload)
    return () => document.removeEventListener('visibilitychange', reload)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    pref('theme', theme)
  }, [theme])
  useEffect(() => {
    const timer = setTimeout(() => tip(''), 1800)
    return () => clearTimeout(timer)
  }, [toast])
  // A single history entry keeps the phone's back gesture inside the open sheet.
  const sheetOpen = !!modal || !!writing
  const sheetCount = useRef(0)
  sheetCount.current = sheets.length
  useEffect(() => {
    if (!sheetOpen) return
    const push = () => history.pushState({ plannerSheet: true }, '')
    if (!history.state?.plannerSheet) push()
    function pop() {
      if (ideaBack.current) {
        push()
        ideaBack.current()
        return
      }
      if (!sheetCount.current) return
      if (sheetCount.current > 1 || pending.current) push()
      back()
    }
    window.addEventListener('popstate', pop)
    return () => {
      window.removeEventListener('popstate', pop)
      if (history.state?.plannerSheet) history.back()
    }
  }, [sheetOpen])
  const value: Context = {
    s,
    project,
    list,
    rows,
    page,
    folder,
    tab,
    modal,
    back: sheets.length > 1 ? back : undefined,
    target,
    nav,
    show,
    open,
    writeIdea,
    create,
    save,
    run,
    busy,
    error,
    refresh,
    updated: updated.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false }),
    notify: tip,
    theme,
    setTheme: changeTheme,
  }
  return (
    <AppContext.Provider value={value}>
      {s.me?.scope !== 'owner' ? (
        <Shared />
      ) : (
        <>
          {writing && (
            <Suspense
              fallback={
                <p className="pad" role="status">
                  Abriendo idea…
                </p>
              }
            >
              <IdeaEditor
                key={writing.item.id}
                item={writing.item}
                sequence={writing.sequence}
                leave={leaveIdea}
                onBack={ideaBack}
              />
            </Suspense>
          )}
          <div className="app" hidden={!!writing}>
            <Sidebar />
            <main>
              {page !== 'Plano' && (
                <header className={page === 'Inicio' ? 'desktop' : ''}>
                  <div className="line">
                    {['Ideas', 'Invitados'].includes(page) && (
                      <button
                        className="plain-icon back-project"
                        aria-label="Volver a proyecto"
                        onClick={() => nav('Proyecto')}
                      >
                        <ChevronLeft />
                      </button>
                    )}
                    {page === 'Proyecto' ? (
                      <h1>
                        <span className="desktop">{page}</span>
                        <button className="mobile project-title" onClick={() => show('Proyectos')}>
                          <span>{project.title}</span>
                          <ChevronDown size={18} />
                        </button>
                      </h1>
                    ) : (
                      <h1>{page}</h1>
                    )}
                  </div>
                  <div className="desktop line">
                    <button className="search-box" onClick={() => show('Buscar')}>
                      <Search size={17} />
                      Buscar en todo el espacio
                    </button>
                    <button className="round" aria-label="Avisos" onClick={() => show('Avisos')}>
                      <Bell />
                    </button>
                    <button className="primary" onClick={add}>
                      <Plus />
                      {page === 'Ideas'
                        ? 'Nueva idea'
                        : page === 'Invitados'
                          ? 'Invitado'
                          : page === 'Agenda' && tab === 'Tareas'
                            ? 'Tarea'
                            : 'Agregar'}
                    </button>
                  </div>
                  <MobileTools />
                </header>
              )}
              {error && !modal && (
                <div className="error" role="alert">
                  {error}
                  <button className="link" onClick={refresh}>
                    Actualizar
                  </button>
                </div>
              )}
              {page === 'Inicio' ? (
                <Home />
              ) : page === 'Finanzas' ? (
                <Finance />
              ) : page === 'Agenda' ? (
                <Agenda />
              ) : page === 'Plano' ? (
                <Suspense
                  fallback={
                    <p className="pad" role="status">
                      Abriendo el plano…
                    </p>
                  }
                >
                  <Planner key={project.id + tab} />
                </Suspense>
              ) : (
                <Project key={project.id + page + folder} />
              )}
            </main>
            <nav className="bottom" aria-label="Principal">
              {mainPages.map((p, i) => {
                const I = icons[i]
                return (
                  <button
                    key={p}
                    aria-current={
                      p === page || (p === 'Proyecto' && !mainPages.includes(page)) ? 'page' : undefined
                    }
                    className={p === page || (p === 'Proyecto' && !mainPages.includes(page)) ? 'active' : ''}
                    onClick={() => nav(p)}
                  >
                    <I />
                    {p}
                  </button>
                )
              })}
              <button
                className="fab"
                aria-label={
                  page === 'Ideas'
                    ? 'Nueva idea'
                    : page === 'Invitados'
                      ? 'Agregar invitado'
                      : page === 'Agenda' && tab === 'Tareas'
                        ? 'Nueva tarea'
                        : 'Agregar'
                }
                onClick={add}
              >
                {page === 'Ideas' ? <SquarePen size={23} /> : <Plus size={25} />}
              </button>
            </nav>
            <Dialogs key={modal + target?.id} />
          </div>
        </>
      )}
      {toast && !modal && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </AppContext.Provider>
  )
}
function App() {
  const [user, setUser] = useState<User | null>(),
    [space, set] = useState<Space>(),
    [access, info] = useState('')
  async function load(code?: string) {
    const u = auth.currentUser
    if (!u) return
    try {
      if (registration) await registration.catch(() => undefined)
      if (auth.currentUser?.uid !== u.uid) return
      const data = await api(code ? { action: 'claim', code, op: uid() } : { action: 'read' })
      if (auth.currentUser?.uid !== u.uid) return
      if (data.setup) info('setup')
      else set(data)
    } catch (e) {
      if (auth.currentUser?.uid !== u.uid) return
      if (code) alert(message(e))
      else info(message(e))
    }
  }
  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        setUser(u)
        set(undefined)
        info('')
        if (u) void load()
        else document.documentElement.dataset.theme = 'Sistema'
      }),
    [],
  )
  if (user === undefined)
    return (
      <div className="splash">
        <Brand />
      </div>
    )
  if (user && space) return <Workspace initial={space} />
  return <Auth user={user} access={access} onLoad={load} />
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
createRoot(document.getElementById('root')!).render(<App />)
