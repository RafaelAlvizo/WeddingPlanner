import { useState } from 'react'
import { signOut } from 'firebase/auth'
import {
  Settings,
  Share2,
  History,
  Trash2,
  Download,
  LogOut,
  Bell,
  Camera,
  Clock,
  UserPlus,
  Mail,
  Folder,
  Map as MapIcon,
  FileText,
  Users,
  Wallet,
  Archive,
  Image as Picture,
} from 'lucide-react'
import { api, auth, message, pref } from './client'
import { Field, Head, Row, Seg, Select, Toggle, Uploads, useApp, useAsset, type Modal } from './ui'
import { preview, stamp, types, retention, today, type Access } from './domain'

function Sharing() {
  const { project, list, run, s, busy, tab } = useApp()
  const [email, change] = useState(''),
    [scope, select] = useState(tab === 'Cronograma' ? 'schedule' : 'owner'),
    [comment, allow] = useState(false),
    [names, label] = useState(false),
    [saved, set] = useState('')
  const access: Access = { email: email.trim().toLowerCase(), project: project.id, scope, comment, names }
  const resource = list.find((i) => i.id === scope),
    sample = preview(s, access)
  const url = location.origin,
    invite =
      'Te invité a nuestro espacio de Rafa y Deyi. Regístrate o inicia sesión con este mismo correo para entrar. ' +
      url
  const member = s.access.find((a) => a.email === auth.currentUser?.email?.toLowerCase())
  return (
    <div className="stack">
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          if (await run({ action: 'invite', access }, false)) {
            set(access.email)
            change('')
          }
        }}
      >
        <Field
          label="Correo de la persona"
          value={email}
          set={change}
          type="email"
          required
          hint="nombre@correo.com"
        />
        <Select
          label="Acceso"
          value={scope}
          set={select}
          values={[
            { id: 'owner', title: 'Mi pareja · control total' },
            { id: 'schedule', title: 'Cronograma del día' },
            ...list
              .filter((i) => ['folder', 'note', 'file', 'idea', 'plan'].includes(i.kind))
              .map((i) => ({ ...i, title: types[i.kind] + ' · ' + i.title })),
          ]}
        />
        {scope !== 'owner' && <Toggle label="Permitir comentarios" value={comment} set={allow} />}
        {resource?.kind === 'plan' && (
          <Toggle label="Incluir nombres en el plano" value={names} set={label} />
        )}
        <div className="notice">
          <b>Vista previa</b>
          {scope === 'owner' ? (
            <p>Ambos podrán administrar todos los proyectos, los ahorros, los archivos y los accesos.</p>
          ) : (
            <>
              <p>{comment ? 'Lectura y comentarios' : 'Solo lectura'} · sin acceso a las finanzas.</p>
              {resource?.kind === 'folder' && <p>Incluye las subcarpetas y los archivos futuros.</p>}
              <small>
                {sample.items
                  .filter((i) => i.kind !== 'guest')
                  .map((i) => i.title)
                  .join(' · ') || 'Sin elementos todavía'}
              </small>
            </>
          )}
        </div>
        <button className="primary" disabled={busy}>
          <UserPlus />
          Invitar por correo
        </button>
        <small>
          La cuenta que use ese correo recibirá acceso sin verificación. Revisa la dirección antes de
          guardarla.
        </small>
      </form>
      {saved && (
        <div className="box stack">
          <b>Invitación guardada para {saved}</b>
          <a
            className="btn"
            href={
              'mailto:' +
              encodeURIComponent(saved) +
              '?subject=' +
              encodeURIComponent('Rafa & Deyi · Invitación') +
              '&body=' +
              encodeURIComponent(invite)
            }
          >
            <Mail />
            Enviar desde mi correo
          </a>
          <button
            className="btn"
            onClick={async () => {
              if (navigator.share) await navigator.share({ text: invite }).catch(() => {})
              else {
                await navigator.clipboard.writeText(invite)
                alert('Enlace copiado')
              }
            }}
          >
            <Share2 />
            Compartir enlace
          </button>
        </div>
      )}
      <Head title="Personas con acceso" />
      <div className="card">
        {s.access.map((a) => (
          <Row
            key={a.email}
            title={a.email}
            info={
              (a.scope === 'owner'
                ? 'Pareja'
                : a.scope === 'schedule'
                  ? 'Cronograma'
                  : s.items.find((i) => i.id === a.scope)?.title || 'Elemento') +
              ' · ' +
              (a.uid ? 'Activo' : 'Pendiente')
            }
            end={
              a.email !== member?.email && (
                <button
                  className="link danger"
                  disabled={busy}
                  onClick={() => {
                    if (confirm('¿Revocar el acceso de ' + a.email + '?'))
                      run({ action: 'revoke', access: a }, false)
                  }}
                >
                  Revocar
                </button>
              )
            }
          />
        ))}
      </div>
    </div>
  )
}
function Notifications() {
  const [days, anticipate] = useState(pref('days') || '1'),
    [info, say] = useState(''),
    [working, set] = useState(false)
  async function configure(action: string) {
    set(true)
    try {
      if (!('PushManager' in window) || !('Notification' in window) || !navigator.serviceWorker)
        throw Error('Abre la app instalada en un dispositivo compatible.')
      if (
        Notification.permission !== 'granted' &&
        action === 'subscribe' &&
        (await Notification.requestPermission()) !== 'granted'
      )
        throw Error('Los avisos están bloqueados. Actívalos en los ajustes del dispositivo.')
      const reg = await navigator.serviceWorker.ready
      let sub = await reg.pushManager.getSubscription()
      if (!sub && action === 'subscribe')
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: import.meta.env.VITE_VAPID_PUBLIC_KEY,
        })
      if (!sub) throw Error('Activa los avisos primero.')
      await api({ action, sub, days })
      pref('days', days)
      if (action === 'unsubscribe') await sub.unsubscribe()
      say(
        action === 'test'
          ? 'Prueba enviada.'
          : action === 'subscribe'
            ? 'Avisos activados.'
            : 'Avisos desactivados.',
      )
    } catch (e) {
      say(message(e))
    } finally {
      set(false)
    }
  }
  return (
    <div className="stack">
      <p>
        En iPhone, abre la app en Safari, toca Compartir y elige «Agregar a pantalla de inicio». Ábrela desde
        el icono antes de activar los avisos.
      </p>
      <Field label="Anticipación en días" type="number" min={0} max={30} value={days} set={anticipate} />
      <small>Un aviso diario por pendiente, sin nombres ni importes en la pantalla bloqueada.</small>
      {['Activar avisos', 'Enviar aviso de prueba', 'Desactivar en este dispositivo'].map((t, i) => (
        <button
          key={t}
          className={i ? 'btn' : 'primary'}
          disabled={working}
          onClick={() => configure(['subscribe', 'test', 'unsubscribe'][i])}
        >
          {t}
        </button>
      ))}
      {info && <div className="notice">{info}</div>}
    </div>
  )
}
function Cover() {
  const { project, save, busy } = useApp()
  const [files, change] = useState(project.files || []),
    [pending, wait] = useState(false),
    [position, set] = useState(project.position ?? 37)
  const src = useAsset(files[0])
  return (
    <div className="stack">
      <div
        className="hero"
        style={{
          backgroundImage: 'url("' + (src || '/portada.webp') + '")',
          backgroundPosition: 'center ' + position + '%',
        }}
      />
      <Field
        label="Encuadre vertical"
        type="range"
        min={0}
        max={100}
        value={position}
        set={(v) => set(Number(v))}
      />
      <Uploads photoOnly files={files} change={change} pending={wait} />
      <button
        className="primary"
        disabled={pending || busy}
        onClick={() => save([{ ...project, files, position }])}
      >
        Guardar portada
      </button>
    </div>
  )
}
function ExportPanel() {
  const { s, project, nav } = useApp()
  const [scope, select] = useState(project.title),
    [issue, say] = useState(''),
    [busy, set] = useState(false)
  async function exportData(i: number) {
    if (i === 4) return nav('Plano')
    set(true)
    say('Preparando descarga…')
    try {
      const { makeExport } = await import('./exports')
      await makeExport(s, i, scope === project.title ? project.id : undefined)
      say('Descarga preparada.')
    } catch (e) {
      say(message(e))
    } finally {
      set(false)
    }
  }
  return (
    <div className="stack">
      <Seg values={[project.title, 'Espacio completo']} value={scope} set={select} />
      <div className="card">
        {[
          'Finanzas',
          'Invitados',
          'Gastos y comprobantes',
          'Archivos y fotos',
          'Plano',
          'Respaldo completo',
        ].map((v, i) => (
          <Row
            title={v}
            key={v}
            icon={[Wallet, Users, FileText, Picture, MapIcon, Archive][i]}
            info={
              [
                'XLSX',
                'XLSX',
                'PDF y anexos en ZIP',
                'ZIP',
                'PDF o PNG desde el editor',
                'ZIP con JSON y originales',
              ][i]
            }
            end={<Download />}
            onClick={busy ? undefined : () => exportData(i)}
          />
        ))}
      </div>
      {issue && <div className="notice">{issue}</div>}
      <small>Los datos exportados pueden ser sensibles. Guarda el archivo en un lugar privado.</small>
    </div>
  )
}
export function Profile() {
  const { modal, show, theme, setTheme, target, project, s, rows, run, busy } = useApp()
  const [name, filter] = useState(''),
    [date, choose] = useState(''),
    [kind, change] = useState(''),
    [pid, select] = useState(''),
    [count, more] = useState(30)
  if (modal === 'Perfil')
    return (
      <div className="stack">
        <h2>{auth.currentUser?.displayName}</h2>
        <small>{auth.currentUser?.email} · Control total</small>
        <div className="card">
          {(['Ajustes', 'Compartir', 'Historial', 'Papelera', 'Exportaciones'] as Modal[]).map((m, i) => (
            <Row
              key={m}
              title={m}
              icon={[Settings, Share2, History, Trash2, Download][i]}
              info={
                [
                  'Tema, avisos, foto de portada',
                  'Invitar y revisar accesos',
                  'Cambios de ambos',
                  'Se conserva 15 días',
                  'XLSX, PDF, ZIP y respaldo',
                ][i]
              }
              onClick={() => show(m)}
            />
          ))}
        </div>
        <button className="btn" onClick={() => signOut(auth)}>
          <LogOut />
          Cerrar sesión
        </button>
      </div>
    )
  if (modal === 'Ajustes')
    return (
      <div className="stack">
        <Seg values={['Claro', 'Oscuro', 'Sistema']} value={theme} set={setTheme} />
        <div className="card">
          <Row
            title="Invitar a otro usuario"
            info="Correo y permisos"
            icon={UserPlus}
            onClick={() => show('Compartir')}
          />
          <Row
            title="Foto de portada"
            info="Cambiar o reencuadrar"
            icon={Camera}
            onClick={() => show('Portada')}
          />
          <Row title="Avisos en este dispositivo" icon={Bell} onClick={() => show('Avisos')} />
          <Row
            title="Proyecto y zona horaria"
            info={project.zone}
            icon={Clock}
            onClick={() => show('Editar', project)}
          />
          <Row title="Mis proyectos" icon={Folder} onClick={() => show('Proyectos')} />
        </div>
      </div>
    )
  if (modal === 'Portada') return <Cover />
  if (modal === 'Compartir') return <Sharing />
  if (modal === 'Avisos') return <Notifications />
  if (modal === 'Exportaciones') return <ExportPanel />
  if (modal === 'Papelera') {
    const deleted = s.items.filter((i) => i.deleted && i.deleted + retention > Date.now())
    return (
      <div className="stack">
        <small>
          Disponibles 15 días desde la eliminación. Restaurar movimientos vuelve a aplicar sus importes.
        </small>
        {deleted.length ? (
          deleted.map((i) => (
            <div key={i.id} className="card">
              <Row
                title={i.title}
                info={'Vence ' + stamp(i.deleted! + retention)}
                end={
                  <button
                    disabled={busy}
                    className="btn"
                    onClick={() => run({ action: 'restore', id: i.id }, false)}
                  >
                    Restaurar
                  </button>
                }
              />
            </div>
          ))
        ) : (
          <p>La papelera está vacía.</p>
        )}
      </div>
    )
  }
  const entries = s.history.filter(
    (e) =>
      (!target || e.id === target.id) &&
      (!name || name === e.by) &&
      (!kind || e.kind === kind) &&
      (!pid || pid === e.project) &&
      (!date || date === today(project.zone, e.at)),
  )
  return (
    <div className="stack">
      <div className="grid2">
        <Select
          label="Persona"
          value={name}
          set={filter}
          none="Todas"
          values={[...new Set(s.history.map((e) => e.by))]}
        />
        <Field label="Fecha" type="date" value={date} set={choose} />
        <Select
          label="Tipo"
          none="Todos"
          value={kind}
          set={change}
          values={Object.entries({ ...types, access: 'Accesos' }).map(([id, title]) => ({ id, title }))}
        />
        <Select
          label="Proyecto"
          value={pid}
          set={select}
          values={rows.filter((i) => i.kind === 'project')}
          none="Todos"
        />
      </div>
      <div className="card">
        {entries.slice(0, count).map((h, i) => (
          <Row key={i} title={h.by + ' ' + h.action + ' ' + h.title} info={stamp(h.at)}>
            <span className="initial">{h.by[0]}</span>
          </Row>
        ))}
      </div>
      {entries.length > count && (
        <button className="btn" onClick={() => more(count + 30)}>
          Ver más
        </button>
      )}
    </div>
  )
}
