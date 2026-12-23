import { useEffect, useState, useRef, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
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
  Save,
} from 'lucide-react'
import { api, auth, demo, message, pref } from './client'
import {
  AppContext,
  Empty,
  Head,
  Icon,
  Row,
  Sheet,
  Status,
  useApp,
  useAsset,
  Progress,
  Update,
  type Context,
  type Modal,
} from './ui'
import {
  live,
  blank,
  uid,
  types,
  balances,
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
import { Finance, MoneyModal } from './finance'
import { Agenda, TaskList, Project, Shared, SearchPanel, Library } from './project'
import { Profile } from './profile'
import { Planner } from './plan'
import './style.css'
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
    reset = mode === 'Recuperar contraseña',
    verify = user && !user.emailVerified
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
        if (verify) {
          await user.reload()
          if (!user.emailVerified) {
            say('Todavía falta verificar tu correo.')
            return
          }
          await user.getIdToken(true)
        }
        await onLoad(code)
      } else if (create) {
        const { user: u } = await createUserWithEmailAndPassword(auth, email.trim(), password)
        await updateProfile(u, { displayName: name.trim() })
        await sendEmailVerification(u)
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
      wait(false)
    }
  }
  return (
    <main className="login">
      <div className="login-photo">
        <div>
          <Brand />
          <p>Nuestro espacio privado para la boda y lo que sigue.</p>
        </div>
      </div>
      <div className="login-side">
        <form onSubmit={submit} className="stack">
          <h2>
            {user
              ? verify
                ? 'Verifica tu correo'
                : access === 'setup'
                  ? 'Abre tu espacio'
                  : 'Tu acceso'
              : mode}
          </h2>
          {user ? (
            <>
              {verify ? (
                <>
                  <p>
                    Enviamos un enlace a <b>{user.email}</b>. Ábrelo y regresa aquí para continuar.
                  </p>
                  <button
                    type="button"
                    className="link"
                    onClick={() =>
                      sendEmailVerification(user)
                        .then(() => say('Enlace enviado.'))
                        .catch(() => say('Espera un momento e intenta otra vez.'))
                    }
                  >
                    Reenviar enlace
                  </button>
                </>
              ) : access === 'setup' ? (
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
          <button disabled={busy} className="primary">
            {busy
              ? 'Un momento…'
              : user
                ? verify
                  ? 'Ya verifiqué mi correo'
                  : access === 'setup'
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
                : 'Solo Rafa y Deyi, cada quien con su cuenta. El acceso de invitados es por invitación.'}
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
const moduleIcons = [Users, Map, Store, Clock, Lightbulb, CheckCircle]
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
  const { show } = useApp()
  return (
    <div className="line tools">
      <button className="round" aria-label="Buscar" onClick={() => show('Buscar')}>
        <Search />
      </button>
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
            <button
              className={p === page || (p === 'Proyecto' && !mainPages.includes(page)) ? 'current' : ''}
              onClick={() => nav(p)}
              key={p}
            >
              <I />
              {p}
            </button>
          )
        })}
      </div>
      <div className="folders">
        <small>CARPETAS</small>
        <button onClick={() => nav('Proyecto', '', '')}>
          <ChevronDown />
          {project.title}
        </button>
        {folders()}
        {['Invitados', 'Plano', 'Proveedores', 'Cronograma', 'Ideas', 'Tareas'].map((p, i) => {
          const I = moduleIcons[i]
          return (
            project.modules?.includes(p) && (
              <div className="tree" key={p}>
                <button onClick={() => (['Cronograma', 'Tareas'].includes(p) ? nav('Agenda', p) : nav(p))}>
                  <I />
                  {p}
                </button>
              </div>
            )
          )
        })}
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
  const { project, nav, show, list, rows, s, open, create } = useApp()
  const cover = useAsset(project.files?.[0], false),
    balance = balances(rows),
    has = rows.some((i) => ['opening', 'saving', 'payment'].includes(i.kind) && !i.draft)
  const due = upcoming(list)[0],
    tasks = list.filter((i) => i.kind === 'task'),
    day = today(project.zone),
    days = project.date ? Math.round((Date.parse(project.date) - Date.parse(day)) / 86400000) : 0
  const guests = list.filter((i) => i.kind === 'guest'),
    ideas = list.filter((i) => i.kind === 'idea').sort((a, b) => b.time - a.time),
    plan = getPlan(list, project)
  const done = tasks.filter((i) => i.done).length,
    pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0
  return (
    <div className="split">
      <div className="content home">
        <div
          className="hero"
          style={{
            backgroundImage:
              'linear-gradient(0deg,rgba(12,24,18,.72),rgba(20,28,21,.1) 90%),url("' +
              (cover || '/portada.webp') +
              '")',
            backgroundPosition: 'center ' + (project.position ?? 37) + '%',
          }}
        >
          <div className="line mobile">
            <ProjectButton />
            <MobileTools />
          </div>
          <div className="line">
            <div>
              <Brand />
              {project.date ? (
                <button className="date-btn" onClick={() => show('Editar', project)}>
                  {days > 0
                    ? 'Faltan ' + days + ' días'
                    : days === 0
                      ? '¡Es hoy!'
                      : 'Hace ' + Math.abs(days) + ' días'}{' '}
                  <span>· &nbsp;{dateText(project.date, true)}</span>
                </button>
              ) : (
                <button className="glass" onClick={() => show('Editar', project)}>
                  <Plus size={16} />
                  Agregar fecha
                </button>
              )}
            </div>
            <button className="round" aria-label="Cambiar portada" onClick={() => show('Portada', project)}>
              <Camera />
            </button>
          </div>
        </div>
        <Update />
        <div className="duo balance-cards">
          <div className="savings">
            <button className="line wide" onClick={() => nav('Finanzas', 'Resumen')}>
              Ahorro total de ambos <ChevronRight />
            </button>
            <button className="amount" onClick={() => show('Movimientos')}>
              {money(balance.total)}
            </button>
            {has ? (
              <div className="trio">
                {['Rafa', 'Deyi', 'Conjunto'].map((f, i) => (
                  <button key={f} onClick={() => show('Movimientos')}>
                    <small>{f}</small>
                    {money(balance.byFund[i])}
                  </button>
                ))}
              </div>
            ) : (
              <>
                <small>Aún no hay saldos registrados.</small>
                <button className="btn gold wide" onClick={() => create('opening')}>
                  <Plus /> Registrar saldo inicial
                </button>
              </>
            )}
          </div>
          <button className="card pad next" onClick={() => (due ? open(due.expense) : show('Gasto o pago'))}>
            <span className="line">
              <Icon icon={Receipt} gold />
              <span className="grow">
                <small>Próximo pago</small>
                <strong>{due ? due.expense.title + ' · ' + due.title : 'Sin pagos próximos'}</strong>
                {!due && <small>Los vencimientos aparecerán aquí al registrar gastos.</small>}
              </span>
              <ChevronRight size={16} />
            </span>
            {due && (
              <span className="line payment-sum">
                <b>{money(due.amount)}</b>
                <small>Vence {dateText(due.date)}</small>
                <Status value="Pendiente" />
              </span>
            )}
          </button>
        </div>
        <div className="duo lower">
          <div>
            <Head title="Tareas de hoy" action="Ver agenda" click={() => nav('Agenda', 'Hoy')} />
            <TaskList items={list} day={day} />
          </div>
          <div>
            <Head title={project.title} action="Ver proyecto" click={() => nav('Proyecto', '', '')} />
            <div className="grid2">
              {project.modules?.includes('Invitados') && (
                <div className="card">
                  <Row
                    icon={Users}
                    title={guests.filter((i) => i.status === 'Confirmado').length + ' de ' + guests.length}
                    info="Invitados confirmados"
                    onClick={() => nav('Invitados')}
                    end={false}
                  />
                </div>
              )}
              {project.modules?.includes('Plano') && (
                <div className="card">
                  <Row
                    icon={Map}
                    title="Plano activo"
                    info={plan?.title || 'Crear plano'}
                    onClick={() => nav('Plano')}
                    end={false}
                  />
                </div>
              )}
              {project.modules?.includes('Ideas') && (
                <div className="card">
                  <Row
                    icon={Lightbulb}
                    gold
                    title="Últimas ideas"
                    info={ideas[0]?.title || 'Agregar idea'}
                    onClick={() => nav('Ideas')}
                    end={false}
                  />
                </div>
              )}
              {project.modules?.includes('Tareas') && (
                <div className="card">
                  <Row
                    icon={CheckCircle}
                    title={'Progreso ' + pct + '%'}
                    info={
                      <>
                        <Progress n={pct} total={100} />
                        {done} de {tasks.length} tareas
                      </>
                    }
                    onClick={() => nav('Agenda', 'Tareas')}
                    end={false}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <aside className="pane desktop">
        <h2>Actividad reciente</h2>
        {s.history.slice(0, 5).map((h, i) => {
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
        <Head title="Últimas ideas" />
        {ideas.length ? (
          <Library items={ideas.slice(0, 4)} view="Cuadrícula" />
        ) : (
          <Empty
            title="Sin ideas todavía"
            icon={Lightbulb}
            button="Agregar idea"
            click={() => create('idea')}
          />
        )}
      </aside>
    </div>
  )
}
const choices: [Kind, string, typeof Plus, string?][] = [
  ['saving', 'Aportación a un fondo', PiggyBank],
  ['transfer', 'Entre fondos o ubicaciones', ArrowRightLeft],
  ['expense', 'Ticket, pendiente o pago', Receipt],
  ['note', 'Texto, listas e imágenes', FileText],
  ['idea', 'Para discutir o decidir', Lightbulb, 'Ideas'],
  ['file', 'Una foto basta', Image],
  ['task', 'Pendiente con fecha', CheckCircle, 'Tareas'],
  ['guest', 'Persona o acompañantes', Users, 'Invitados'],
]
function Dialogs() {
  const { modal, show, create, project, nav, target, error, busy, rows } = useApp()
  if (!modal) return null
  const close = () => {
    if (!busy) show('')
  }
  const title =
    modal === 'Editar' && target
      ? target.rev
        ? 'Editar ' + types[target.kind].toLowerCase()
        : target.kind === 'expense'
          ? target.draft
            ? 'Guardar para después'
            : target.status === 'paid'
              ? 'Ya pagué'
              : 'Registrar gasto pendiente'
          : types[target.kind]
      : modal === 'Detalle' && target
        ? types[target.kind]
        : modal
  return (
    <Sheet title={title} close={close}>
      {error && (
        <div role="alert" className="error">
          {error}
        </div>
      )}
      {modal === 'Agregar' ? (
        <>
          <div className="context-bar">
            <div>
              <small>Se guardará en</small>
              <strong>{project.title}</strong>
            </div>
            <button className="btn" onClick={() => show('Proyectos')}>
              Cambiar
              <ChevronDown />
            </button>
          </div>
          <div className="grid2 quick">
            {choices.map(
              ([k, desc, I, module]) =>
                (!module || project.modules?.includes(module)) && (
                  <button
                    className="card"
                    key={k}
                    onClick={() => (k === 'expense' ? show('Gasto o pago') : create(k))}
                  >
                    <Icon icon={I} />
                    <strong>{k === 'expense' ? 'Gasto o pago' : types[k]}</strong>
                    <small>{desc}</small>
                  </button>
                ),
            )}
          </div>
        </>
      ) : modal === 'Gasto o pago' ? (
        <div className="stack">
          {[
            ['Guardar para después', 'Una foto basta. Queda como borrador.'],
            ['Registrar gasto pendiente', 'Contrato o vencimiento. No descuenta todavía.'],
            ['Ya pagué', 'Registra la ficha y su pago en un solo paso.'],
          ].map(([t, d], i) => (
            <div className="card" key={t}>
              <Row
                icon={[Save, Clock, CheckCircle][i]}
                title={t}
                info={d}
                onClick={() => create('expense', { draft: !i, status: i === 2 ? 'paid' : '' })}
              />
            </div>
          ))}
          <small>Si falta el importe o el origen del pago, se guarda como borrador.</small>
        </div>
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
    [modal, popup] = useState<Modal>(''),
    [target, focus] = useState<Item>(),
    [busy, wait] = useState(false),
    [error, fail] = useState(''),
    [toast, tip] = useState(''),
    [updated, time] = useState(new Date()),
    [theme, changeTheme] = useState(pref('theme') || 'Sistema')
  const pending = useRef(false),
    retry = useRef({ body: '', op: '' }),
    positions = useRef<Record<string, number>>({})
  const rows = live(s),
    project =
      rows.find((p) => p.id === pid && p.kind === 'project') ||
      rows.find((p) => p.kind === 'project') ||
      blank('project', '')
  const list = rows.filter((i) => i.project === project.id && i.kind !== 'project')
  const tab = tabs[page] || ''
  function show(m: Modal, item?: Item) {
    fail('')
    popup(m)
    focus(item)
  }
  function nav(p: string, t?: string, f?: string, id?: string) {
    if (
      document.querySelector('.planner[data-unsaved=yes]') &&
      !document.querySelector('dialog[open]') &&
      !confirm('Hay cambios del plano sin guardar. ¿Salir y perderlos?')
    )
      return
    positions.current[page + folder] = window.scrollY
    if (id) {
      choose(id)
      pref('project', id)
    }
    if (f != null) locate(f)
    if (t != null) select((old) => ({ ...old, [p]: t }))
    goto(p)
    show('')
    requestAnimationFrame(() => window.scrollTo(0, positions.current[p + (f ?? folder)] || 0))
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
    show('Editar', blank(kind, project.id, { ...defaults, ...extra }))
  }
  const run: Context['run'] = async (body, close = true) => {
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
      time(new Date())
      retry.current = { body: '', op: '' }
      if (close) show('')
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
      if (!document.hidden) void refresh()
    }
    document.addEventListener('visibilitychange', reload)
    return () => document.removeEventListener('visibilitychange', reload)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    pref('theme', theme)
  }, [theme])
  useEffect(() => {
    const timer = setTimeout(() => tip(''), 2400)
    return () => clearTimeout(timer)
  }, [toast])
  const value: Context = {
    s,
    project,
    list,
    rows,
    page,
    folder,
    tab,
    modal,
    target,
    nav,
    show,
    open,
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
        <div className="app">
          <Sidebar />
          <main>
            {page !== 'Plano' && (
              <header className={page === 'Inicio' ? 'desktop' : ''}>
                <div className="line">
                  <h1>{page}</h1>
                  {page === 'Proyecto' && (
                    <span className="mobile">
                      <ProjectButton />
                    </span>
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
                  <button className="primary" onClick={() => show('Agregar')}>
                    <Plus />
                    Agregar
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
              <Planner key={project.id + tab} />
            ) : (
              <Project key={project.id + page + folder} />
            )}
          </main>
          <nav className="bottom">
            {mainPages.map((p, i) => {
              const I = icons[i]
              return (
                <button
                  key={p}
                  className={p === page || (p === 'Proyecto' && !mainPages.includes(page)) ? 'active' : ''}
                  onClick={() => nav(p)}
                >
                  <I />
                  {p}
                </button>
              )
            })}
            <button className="fab" aria-label="Agregar" onClick={() => show('Agregar')}>
              <Plus size={30} />
            </button>
          </nav>
          <Dialogs key={modal + target?.id} />
        </div>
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
    if (!u?.emailVerified) return
    try {
      const data = await api(code ? { action: 'claim', code, op: uid() } : { action: 'read' })
      if (auth.currentUser?.uid !== u.uid) return
      if (data.setup) info('setup')
      else set(data)
    } catch (e) {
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
        if (u?.emailVerified) void load()
        else if (!u) document.documentElement.dataset.theme = 'Sistema'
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
