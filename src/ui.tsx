import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  ChevronRight,
  X,
  Plus,
  Check,
  Download,
  Search,
  FileText,
  Camera,
  Image as Picture,
  Folder,
  RefreshCw,
  type LucideIcon,
} from 'lucide-react'
import { download, message, saveBlob, upload } from './client'
import { uid, type Asset, type Item, type Space, type Kind } from './domain'
import type { RequestData } from '../server/commands'
export type Modal =
  | 'Agregar'
  | 'Proyectos'
  | 'Perfil'
  | 'Ajustes'
  | 'Compartir'
  | 'Historial'
  | 'Papelera'
  | 'Exportaciones'
  | 'Buscar'
  | 'Avisos'
  | 'Movimientos'
  | 'Editar'
  | 'Detalle'
  | 'Proyección'
  | 'Distribuir ahorro'
  | 'Portada'
  | ''
export type Context = {
  s: Space
  rows: Item[]
  list: Item[]
  project: Item
  page: string
  folder: string
  tab: string
  modal: Modal
  target?: Item
  nav: (page: string, tab?: string, folder?: string, project?: string) => void
  show: (m: Modal, item?: Item) => void
  back?: () => void
  open: (item: Item) => void
  writeIdea: (item: Item, sequence?: string[]) => void
  create: (kind: Kind, extra?: Partial<Item>) => void
  save: (items: Item[], close?: boolean, op?: string) => Promise<boolean>
  run: (body: Partial<RequestData>, close?: boolean, receive?: (data: Space) => void) => Promise<boolean>
  busy: boolean
  error: string
  refresh: () => Promise<void>
  updated: string
  notify: (msg: string) => void
  theme: string
  setTheme: (v: string) => void
}
export const AppContext = createContext<Context>(null!)
export const useApp = () => useContext(AppContext)
export function Update() {
  const { updated, refresh, busy } = useApp()
  return (
    <div className="update">
      <button className="link" disabled={busy} onClick={() => refresh()}>
        <RefreshCw size={15} /> Actualizar <small>· {updated}</small>
      </button>
    </div>
  )
}
export function Icon({ icon: I, gold = false }: { icon: LucideIcon; gold?: boolean }) {
  return (
    <span className={'tile' + (gold ? ' gold' : '')}>
      <I />
    </span>
  )
}
export function Row({
  icon: I,
  title,
  info,
  end,
  onClick,
  gold,
  children,
}: {
  icon?: LucideIcon
  title: ReactNode
  info?: ReactNode
  end?: ReactNode
  onClick?: () => void
  gold?: boolean
  children?: ReactNode
}) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag className="row" onClick={onClick}>
      {I && <Icon icon={I} gold={gold} />}
      {children}
      <span className="grow">
        <strong>{title}</strong>
        {info && <small>{info}</small>}
      </span>
      {end ?? (onClick && <ChevronRight size={17} />)}
    </Tag>
  )
}
export function Head({ title, action, click }: { title: string; action?: string; click?: () => void }) {
  return (
    <div className="line head">
      <h2>{title}</h2>
      {action && (
        <button className="link" onClick={click}>
          {action}
        </button>
      )}
    </div>
  )
}
export function Empty({
  icon: I = FileText,
  title,
  text,
  button,
  click,
}: {
  icon?: LucideIcon
  title: string
  text?: string
  button?: string
  click?: () => void
}) {
  return (
    <div className="card empty">
      <Icon icon={I} />
      <strong>{title}</strong>
      {text && <small>{text}</small>}
      {button && (
        <button className="btn" onClick={click}>
          <Plus />
          {button}
        </button>
      )}
    </div>
  )
}
export function Sheet({
  title,
  children,
  close,
  back,
}: {
  title: string
  children: ReactNode
  close: () => void
  back?: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        ;(back || close)()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <section>
        <div className="line sheet-head">
          {back && (
            <button className="round" aria-label="Volver" onClick={back}>
              <ArrowLeft />
            </button>
          )}
          <h2 className="grow">{title}</h2>
          <button className="round" aria-label="Cerrar" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  )
}
export function Seg({
  values,
  value,
  set,
  chips = false,
}: {
  values: string[]
  value: string
  set: (s: string) => void
  chips?: boolean
}) {
  return (
    <div className={chips ? 'chips' : 'seg'}>
      {values.map((v) => (
        <button
          type="button"
          key={v}
          className={value === v ? 'selected' : ''}
          aria-pressed={value === v}
          onClick={() => set(v)}
        >
          {v}
        </button>
      ))}
    </div>
  )
}
export function Field({
  label,
  value,
  set,
  type = 'text',
  hint,
  min,
  max,
  step,
  required = false,
  auto = false,
}: {
  label: string
  value?: string | number | null
  set: (v: string) => void
  type?: string
  hint?: string
  min?: number
  max?: number
  step?: number
  required?: boolean
  auto?: boolean
}) {
  return (
    <label>
      {label}
      <input
        type={type === 'money' ? 'text' : type}
        inputMode={type === 'money' ? 'decimal' : undefined}
        value={value ?? ''}
        placeholder={hint || (type === 'money' ? '$0.00' : '')}
        autoFocus={auto}
        min={min}
        max={max}
        step={step}
        required={required}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  )
}
export function Select({
  label,
  value,
  set,
  values,
  none,
}: {
  label: string
  value?: string
  set: (v: string) => void
  values: (string | { id: string; title: string })[]
  none?: string
}) {
  return (
    <label>
      {label}
      <select value={value || ''} onChange={(e) => set(e.target.value)}>
        {none && <option value="">{none}</option>}
        {values.map((x) =>
          typeof x === 'string' ? (
            <option key={x}>{x}</option>
          ) : (
            <option key={x.id} value={x.id}>
              {x.title}
            </option>
          ),
        )}
      </select>
    </label>
  )
}
export function InlinePicker({
  label,
  value,
  choices,
  change,
  children,
  disabled = false,
  className = '',
}: {
  label: string
  value: string
  choices: (string | { id: string; title: string })[]
  change: (v: string) => void
  children: ReactNode
  disabled?: boolean
  className?: string
}) {
  return (
    <label className={'inline-picker ' + className}>
      {children}
      <select
        aria-label={label}
        disabled={disabled}
        value={value}
        onChange={(event) => change(event.target.value)}
      >
        {choices.map((c) =>
          typeof c === 'string' ? (
            <option key={c}>{c}</option>
          ) : (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ),
        )}
      </select>
    </label>
  )
}
export function Toggle({ label, value, set }: { label: string; value?: boolean; set: (v: boolean) => void }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={!!value} onChange={(e) => set(e.target.checked)} />
      {label}
    </label>
  )
}
export function Filter({ q, set, hint = 'Buscar' }: { q: string; set: (s: string) => void; hint?: string }) {
  return (
    <label className="search">
      <Search />
      <input type="search" placeholder={hint} value={q} onChange={(e) => set(e.target.value)} />
    </label>
  )
}
export function Status({ value }: { value?: string }) {
  return value ? (
    <span
      className={
        'badge ' +
        (['Confirmada', 'Pagado', 'Aprobada', 'Confirmado', 'Completada'].includes(value)
          ? 'ok'
          : ['Pendiente', 'Parcial', 'En discusión', 'Por recuperar'].includes(value)
            ? 'gold'
            : '')
      }
    >
      {value}
    </span>
  ) : null
}
export function Progress({ n, total }: { n: number; total?: number | null }) {
  return total && total > 0 ? <progress value={Math.min(n, total)} max={total} /> : null
}
export function useAsset(file?: Asset, small = false) {
  const [src, set] = useState('')
  useEffect(() => {
    let active = true,
      url = ''
    set('')
    if (file)
      download(file, small)
        .then((b) => {
          if (active) {
            url = URL.createObjectURL(b)
            set(url)
          }
        })
        .catch(() => {})
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [file?.id, small])
  return src
}
export function Photo({ file, full = false }: { file: Asset; full?: boolean }) {
  const src = useAsset(file, !full)
  return src ? (
    <img src={src} alt={file.name} loading="lazy" />
  ) : (
    <div className="placeholder">
      <Picture />
    </div>
  )
}
export function Attachment({ file }: { file: Asset }) {
  const [preview, set] = useState(false),
    [error, fail] = useState('')
  const src = useAsset(preview ? file : undefined)
  const picture = file.type.startsWith('image/')
  return (
    <div className="attached">
      {picture && (
        <button className="image" onClick={() => set(true)}>
          <Photo file={file} />
        </button>
      )}
      <div className="line">
        <button className="grow left" onClick={() => set(true)}>
          {file.name}
          <small>{Math.ceil(file.size / 1024)} KB</small>
        </button>
        <button
          className="round"
          aria-label="Descargar"
          onClick={() =>
            download(file)
              .then((b) => saveBlob(b, file.name))
              .catch((e) => fail(message(e)))
          }
        >
          <Download />
        </button>
      </div>
      {error && <small>{error}</small>}
      {preview && (
        <Sheet title={file.name} close={() => set(false)}>
          {src ? (
            picture ? (
              <img className="full" src={src} />
            ) : file.type === 'application/pdf' ? (
              <iframe src={src} title={file.name} />
            ) : (
              <p>Descarga este archivo para abrirlo.</p>
            )
          ) : (
            <small>Cargando…</small>
          )}
          <a className="btn" href={src} download={file.name}>
            Descargar original
          </a>
        </Sheet>
      )}
    </div>
  )
}
type Job = { id: string; file: File; n: number; error?: string }
export function Uploads({
  files = [],
  change,
  pending,
  photoOnly = false,
}: {
  files?: Asset[]
  change: (files: Asset[]) => void
  pending: (b: boolean) => void
  photoOnly?: boolean
}) {
  const [jobs, set] = useState<Job[]>([])
  const order = useRef(files.map((f) => f.id))
  const state = useRef(files)
  state.current = files
  useEffect(() => pending(jobs.length > 0), [jobs.length])
  function start(job: Job) {
    const update = (fields: Partial<Job>) =>
      set((prev) => prev.map((v) => (v.id === job.id ? { ...v, ...fields } : v)))
    update({ error: '', n: 0 })
    upload(job.file, job.id, (n) => update({ n }))
      .then((asset) => {
        state.current = photoOnly
          ? [asset]
          : [...state.current, asset].sort(
              (a, b) => order.current.indexOf(a.id) - order.current.indexOf(b.id),
            )
        change(state.current)
        set((prev) => prev.filter((v) => v.id !== job.id))
      })
      .catch((e) => update({ error: message(e) }))
  }
  function add(input: HTMLInputElement) {
    const group = Array.from(input.files || []).map((file) => ({ file, id: uid(), n: 0 }))
    order.current.push(...group.map((g) => g.id))
    set((prev) => [...prev, ...group])
    group.forEach(start)
    input.value = ''
  }
  return (
    <div className="stack">
      <div className="line">
        {[Camera, Picture, Folder].slice(0, photoOnly ? 2 : 3).map((I, i) => (
          <label key={i} className="btn grow">
            <I />
            {['Cámara', 'Fotos', 'Archivos'][i]}
            <input
              className="visuallyHidden"
              type="file"
              accept={i !== 2 ? 'image/*' : undefined}
              capture={i === 0 ? 'environment' : undefined}
              multiple={!photoOnly}
              onChange={(e) => add(e.target)}
            />
          </label>
        ))}
      </div>
      {jobs.map((j) => (
        <div className="line" key={j.id}>
          <small className="grow">
            {j.file.name} · {j.error || j.n + '%'}
          </small>
          {j.error && (
            <>
              <button type="button" className="btn" onClick={() => start(j)}>
                <RefreshCw />
                Reintentar
              </button>
              <button
                type="button"
                className="round"
                onClick={() => set((prev) => prev.filter((v) => v.id !== j.id))}
              >
                <X />
              </button>
            </>
          )}
        </div>
      ))}
      {files.map((f) => (
        <div key={f.id} className="line">
          <Check />
          <span className="grow">{f.name}</span>
          <button
            type="button"
            aria-label="Quitar"
            className="round"
            onClick={() => change(files.filter((v) => v.id !== f.id))}
          >
            <X />
          </button>
        </div>
      ))}
    </div>
  )
}
