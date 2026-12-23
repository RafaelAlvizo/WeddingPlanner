import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  Pin,
  Paperclip,
  SquarePen,
  Trash2,
  Link as LinkIcon,
  MessageCircle,
  Check,
  Search,
  X,
  History,
} from 'lucide-react'
import { clean, decisions, stamp, dateText, today, types, uid, path, type Item } from './domain'
import { useApp, Photo, InlinePicker, Field, Select, Uploads, Attachment } from './ui'

function Decision({
  item,
  change,
  disabled,
}: {
  item: Item
  change: (status: string) => void
  disabled?: boolean
}) {
  const status = item.status || 'Idea'
  return (
    <InlinePicker
      className="decision"
      value={status}
      choices={decisions}
      change={change}
      disabled={disabled}
      label={'Estado de ' + (item.title || 'la idea')}
    >
      <i data-decision={status} />
      {status}
      <ChevronDown size={14} />
    </InlinePicker>
  )
}

export function Ideas() {
  const { list, project, writeIdea, save, busy, create, rows } = useApp()
  const [q, search] = useState(''),
    [filter, choose] = useState('Todas')
  const day = today(project.zone)
  const ideas = list.filter((i) => i.kind === 'idea')
  const visible = ideas
    .filter(
      (i) =>
        (filter === 'Todas' || (filter === 'Fijadas' ? i.pin : (i.status || 'Idea') === filter)) &&
        clean(
          [
            i.title,
            i.notes,
            i.link,
            i.reason,
            i.files?.map((f) => f.name).join(' '),
            i.comments?.map((c) => c.text).join(' '),
            rows.find((v) => v.id === i.vendor)?.title,
          ].join(' '),
        ).includes(clean(q.trim())),
    )
    .sort((a, b) => Number(!!b.pin) - Number(!!a.pin) || b.time - a.time)
  const sections = ['Fijadas', 'Hoy', 'Anteriores']
  const ids = visible.map((i) => i.id)
  return (
    <div className="content idea-book">
      <div className="line idea-search">
        <label className="search">
          <Search size={18} />
          <input
            aria-label="Buscar ideas"
            type="search"
            placeholder="Buscar ideas"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <InlinePicker
          label="Filtrar ideas"
          choices={['Todas', 'Fijadas', ...decisions]}
          value={filter}
          change={choose}
        >
          {filter}
          <ChevronDown size={15} />
        </InlinePicker>
      </div>
      {!visible.length && (
        <div className="quiet">
          <SquarePen size={32} />
          <h2>{ideas.length ? 'Sin coincidencias' : 'Una idea para recordar'}</h2>
          {ideas.length ? (
            <button
              className="link"
              onClick={() => {
                choose('Todas')
                search('')
              }}
            >
              Ver todas las ideas
            </button>
          ) : (
            <button className="link" onClick={() => create('idea')}>
              Escribir la primera idea
            </button>
          )}
        </div>
      )}
      {sections.map((label, index) => {
        const group = visible.filter(
          (i) => (i.pin ? 0 : today(project.zone, i.time) === day ? 1 : 2) === index,
        )
        return group.length ? (
          <section key={label}>
            <h2>{label}</h2>
            <div className="idea-list">
              {group.map((i) => {
                const file = i.files?.find((f) => f.type.startsWith('image/'))
                const snippet = (i.notes || i.link || i.files?.[0]?.name || '').trim()
                return (
                  <article key={i.id} className="idea-row">
                    <button className="idea-preview" onClick={() => writeIdea(i, ids)}>
                      <span className="idea-copy">
                        <strong>{i.title}</strong>
                        {snippet && <span>{snippet}</span>}
                        <small>
                          {i.pin && <Pin size={13} />}{' '}
                          {today(project.zone, i.time) === day
                            ? new Date(i.time).toLocaleTimeString('es-MX', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : dateText(today(project.zone, i.time))}{' '}
                          · {i.by}
                          {!!i.files?.length && <Paperclip size={13} />}
                          {!!i.comments?.length && <MessageCircle size={13} />}
                        </small>
                      </span>
                      {file && (
                        <span className="idea-thumb">
                          <Photo file={file} />
                        </span>
                      )}
                    </button>
                    <Decision item={i} disabled={busy} change={(status) => save([{ ...i, status }], false)} />
                  </article>
                )
              })}
            </div>
          </section>
        ) : null
      })}
    </div>
  )
}

function TextArea({
  title = false,
  value,
  update,
  focus,
}: {
  title?: boolean
  value: string
  update: (v: string) => void
  focus?: boolean
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const node = ref.current!
    const resize = () => {
      node.style.height = '0px'
      node.style.height = node.scrollHeight + 'px'
    }
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [value])
  return (
    <textarea
      ref={ref}
      autoFocus={focus}
      className={title ? 'idea-title' : 'idea-body'}
      rows={1}
      aria-label={title ? 'Título de la idea' : 'Contenido de la idea'}
      placeholder={title ? 'Título' : 'Escribe aquí…'}
      value={value}
      onChange={(e) => update(e.target.value)}
      onKeyDown={(e) => {
        if (title && e.key === 'Enter' && !e.nativeEvent.isComposing) {
          e.preventDefault()
          document.querySelector<HTMLTextAreaElement>('.idea-body')?.focus()
        }
      }}
    />
  )
}

export function IdeaEditor({
  item,
  sequence,
  leave,
  onBack,
}: {
  item: Item
  sequence: string[]
  leave: (next?: string) => void
  onBack: RefObject<(() => void) | null>
}) {
  const { rows, s, run, busy, error, open } = useApp()
  const [draft, edit] = useState(item),
    [dirty, mark] = useState(false),
    [uploading, pending] = useState(false)
  const [panel, show] = useState(''),
    [comment, writeComment] = useState(''),
    [saving, progress] = useState(false)
  const [failure, fail] = useState(''),
    [discard, askDiscard] = useState(false)
  const nextDraft = useRef(item),
    saved = useRef(item),
    active = useRef<Promise<boolean> | null>(null)
  const exit = useRef(false)
  const list = rows.filter((i) => i.project === draft.project)
  const linked = list.filter((i) => i.id === draft.related || i.id === draft.vendor || i.related === item.id)
  const position = sequence.indexOf(item.id)
  const isBlank = (v: Item) =>
    ![v.title, v.notes, v.link, v.reason].some((t) => t?.trim()) && !v.files?.length
  const files = useRef<HTMLDivElement>(null)
  function patch(change: Partial<Item>) {
    nextDraft.current = { ...nextDraft.current, ...change }
    edit(nextDraft.current)
    mark(true)
    askDiscard(false)
  }
  function toggle(name: string) {
    show(panel === name ? '' : name)
  }
  // Queue a second write if the user continued typing while the first one was in flight.
  async function flush(): Promise<boolean> {
    if (active.current) {
      const ok = await active.current
      if (!ok) return false
      return flush()
    }
    const current = nextDraft.current
    if (saved.current === current || (!current.rev && isBlank(current))) return true
    if (current.link && !/^https?:\/\/\S+$/i.test(current.link.trim())) {
      fail('Revisa el enlace en Más opciones. Debe comenzar con https://')
      return false
    }
    const title =
      current.title.trim() ||
      current.notes?.trim().split('\n')[0].slice(0, 90) ||
      current.files?.[0]?.name ||
      current.link ||
      'Sin título'
    fail('')
    progress(true)
    const work = run(
      { action: 'save', items: [{ ...current, title, link: current.link?.trim() }] },
      false,
      (data) => {
        const updated = data.items.find((x) => x.id === current.id)!
        const newer = nextDraft.current !== current
        saved.current = updated
        nextDraft.current = newer
          ? { ...nextDraft.current, rev: updated.rev, by: updated.by, time: updated.time }
          : updated
        // Leave the user's text untouched while the caret is active.
        edit((d) => ({ ...d, rev: updated.rev, by: updated.by, time: updated.time }))
        mark(newer)
      },
    )
    active.current = work
    try {
      const ok = await work
      if (!ok) fail('Sin guardar')
      return ok
    } finally {
      active.current = null
      progress(false)
    }
  }
  async function go(next?: string, after?: () => void) {
    if (exit.current || uploading) return
    exit.current = true
    try {
      do {
        if (!(await flush())) return
      } while (nextDraft.current !== saved.current && !(!nextDraft.current.rev && isBlank(nextDraft.current)))
      leave(next)
      after?.()
    } finally {
      exit.current = false
    }
  }
  useEffect(() => {
    if (!dirty || saving || uploading || failure || busy) return
    const timer = setTimeout(() => void flush(), 1100)
    return () => clearTimeout(timer)
  }, [draft, dirty, saving, uploading, failure, busy])
  useLayoutEffect(() => {
    onBack.current = () => void go()
    return () => {
      onBack.current = null
    }
  })
  useEffect(() => {
    const prevent = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
        if (panel) show('')
        else onBack.current?.()
      }
    }
    const background = () => {
      if (document.hidden && dirty && !failure && !uploading && !busy) void flush()
    }
    document.addEventListener('visibilitychange', background)
    if (dirty || uploading || saving) window.addEventListener('beforeunload', prevent)
    window.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('visibilitychange', background)
      window.removeEventListener('beforeunload', prevent)
      window.removeEventListener('keydown', escape)
    }
  }, [dirty, uploading, saving, panel, failure, busy])
  useEffect(() => {
    if (panel) files.current?.scrollIntoView({ block: 'start' })
  }, [panel])
  async function addComment() {
    if (!comment.trim() || !(await flush()) || !saved.current.rev) return
    if (
      await run({ action: 'comment', id: saved.current.id, text: comment }, false, (data) => {
        const current = data.items.find((i) => i.id === saved.current.id)!
        const newer = nextDraft.current !== saved.current
        saved.current = current
        nextDraft.current = newer
          ? { ...nextDraft.current, rev: current.rev, comments: current.comments }
          : current
        edit((d) => ({ ...d, rev: current.rev, comments: current.comments }))
        mark(newer)
      })
    )
      writeComment('')
  }
  return (
    <main className="notebook">
      <div className="writing-bar">
        <button className="link" onClick={() => go()} disabled={uploading}>
          <ArrowLeft size={19} />
          Ideas
        </button>
        <small role="status">
          {uploading
            ? 'Subiendo…'
            : saving
              ? 'Guardando…'
              : failure || dirty
                ? 'Sin guardar'
                : draft.rev
                  ? 'Guardado'
                  : ''}
        </small>
        <button className="link" onClick={() => go()} disabled={uploading}>
          Listo
        </button>
      </div>
      {(error || failure) && (
        <div className="error" role="alert">
          {error || failure}
          <div className="line wrap">
            <button className="link" disabled={busy} onClick={() => flush()}>
              Reintentar
            </button>
            {draft.rev > 0 && (
              <button
                className="link"
                disabled={busy}
                onClick={() => {
                  patch({ id: uid(), rev: 0, title: draft.title + ' · copia', comments: [] })
                  void go()
                }}
              >
                Guardar copia
              </button>
            )}
            <button className="link" disabled={busy} onClick={() => askDiscard(true)}>
              Descartar cambios
            </button>
          </div>
          {discard && (
            <button className="btn" onClick={() => leave()}>
              Salir sin guardar
            </button>
          )}
        </div>
      )}
      <div className="note-context line">
        <Decision item={draft} change={(status) => patch({ status })} />
        <div className="line">
          <button
            className="plain-icon"
            aria-label="Fijar idea"
            aria-pressed={!!draft.pin}
            onClick={() => patch({ pin: !draft.pin })}
          >
            <Pin size={18} fill={draft.pin ? 'currentColor' : 'none'} />
          </button>
          <button
            className="plain-icon"
            aria-label="Adjuntar"
            aria-expanded={panel === 'files'}
            onClick={() => toggle('files')}
          >
            <Paperclip size={19} />
          </button>
          <button
            className="plain-icon"
            aria-label="Más opciones"
            aria-expanded={panel === 'extra'}
            onClick={() => toggle('extra')}
          >
            <Ellipsis />
          </button>
        </div>
      </div>
      <article className="idea-page">
        <TextArea title value={draft.title} update={(title) => patch({ title })} focus={!draft.rev} />
        <TextArea value={draft.notes || ''} update={(notes) => patch({ notes })} />
        {draft.link && /^https?:\/\//i.test(draft.link) && (
          <a className="link" href={draft.link} target="_blank" rel="noreferrer">
            <LinkIcon size={15} />
            Abrir enlace
          </a>
        )}
        {draft.files?.map((f) => (
          <Attachment file={f} key={f.id} />
        ))}
        <div ref={files}>
          <div hidden={panel !== 'files'}>
            <Uploads files={draft.files} change={(files) => patch({ files })} pending={pending} />
          </div>
          {panel === 'extra' && (
            <div className="stack note-extras">
              <div className="line">
                <strong>Más opciones</strong>
                <button className="plain-icon" aria-label="Ocultar opciones" onClick={() => show('')}>
                  <X />
                </button>
              </div>
              <Field label="Enlace" value={draft.link} hint="https://" set={(link) => patch({ link })} />
              <Field label="Motivo de la decisión" value={draft.reason} set={(reason) => patch({ reason })} />
              {!draft.rev && rows.filter((i) => i.kind === 'project').length > 1 && (
                <Select
                  label="Proyecto"
                  value={draft.project}
                  values={rows.filter((i) => i.kind === 'project')}
                  set={(project) => patch({ project, parent: '', related: '', vendor: '' })}
                />
              )}
              <Select
                label="Carpeta"
                value={draft.parent}
                none="Sin carpeta"
                values={list
                  .filter((i) => i.kind === 'folder')
                  .map((i) => ({
                    id: i.id,
                    title: path(rows, i)
                      .map((p) => p.title)
                      .join(' / '),
                  }))}
                set={(parent) => patch({ parent })}
              />
              <Select
                label="Proveedor"
                value={draft.vendor}
                none="Sin proveedor"
                values={list.filter((i) => i.kind === 'vendor')}
                set={(vendor) => patch({ vendor })}
              />
              <Select
                label="Vincular a"
                value={draft.related}
                none="Sin vínculo"
                values={list
                  .filter((i) => i.id !== draft.id && !['project', 'vendor', 'shortcut'].includes(i.kind))
                  .map((i) => ({ id: i.id, title: types[i.kind] + ' · ' + i.title }))}
                set={(related) => patch({ related })}
              />
              <Field
                label="Orden en la carpeta"
                type="number"
                min={0}
                value={draft.order || ''}
                set={(v) => patch({ order: Number(v) })}
              />
              {!!draft.rev && (
                <>
                  <details className="fold">
                    <summary>
                      <History size={17} />
                      Historial
                    </summary>
                    {s.history
                      .filter((h) => h.id === draft.id)
                      .map((h, i) => (
                        <p key={i}>
                          {h.by} {h.action}
                          <small>{stamp(h.at)}</small>
                        </p>
                      ))}
                  </details>
                  <button
                    className="link danger"
                    disabled={busy || uploading}
                    onClick={async () => {
                      if (
                        confirm('¿Enviar esta idea a la papelera?') &&
                        (await run({ action: 'trash', id: item.id }, false))
                      )
                        leave()
                    }}
                  >
                    <Trash2 size={17} />
                    Eliminar idea
                  </button>
                </>
              )}
            </div>
          )}
        </div>
        {linked.map((i) => (
          <button key={i.id} className="link" onClick={() => go(undefined, () => open(i))}>
            <LinkIcon size={15} />
            {i.title}
          </button>
        ))}
        {!!draft.rev && (
          <details className="fold note-comments">
            <summary>
              <MessageCircle size={17} />
              Comentarios {draft.comments?.length || ''}
            </summary>
            {draft.comments?.map((c, i) => (
              <p key={i}>
                <small>
                  {c.by} · {stamp(c.time)}
                </small>
                {c.text}
              </p>
            ))}
            <form
              className="line"
              onSubmit={(e) => {
                e.preventDefault()
                void addComment()
              }}
            >
              <input
                placeholder="Escribir comentario"
                value={comment}
                onChange={(e) => writeComment(e.target.value)}
              />
              <button aria-label="Comentar" className="plain-icon" disabled={!comment.trim() || busy}>
                <Check />
              </button>
            </form>
          </details>
        )}
      </article>
      {sequence.length > 1 && (
        <div className="note-turn line">
          <button
            className="link"
            disabled={uploading || position < 1}
            onClick={() => go(sequence[position - 1])}
          >
            <ChevronLeft size={18} />
            Anterior
          </button>
          <small>
            {position + 1} de {sequence.length}
          </small>
          <button
            className="link"
            disabled={uploading || position === sequence.length - 1}
            onClick={() => go(sequence[position + 1])}
          >
            Siguiente
            <ChevronRight size={18} />
          </button>
        </div>
      )}
    </main>
  )
}
