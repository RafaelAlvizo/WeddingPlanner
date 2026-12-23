import { useEffect, useRef, useState, type PointerEvent, type FormEvent } from 'react'
import {
  GripVertical,
  Plus,
  ArrowUp,
  ChevronDown,
  Calendar,
  Users,
  Search,
  Check,
  UserRound,
  X,
} from 'lucide-react'
import { useApp, InlinePicker } from './ui'
import { blank, clean, dateText, stageOf, setStage, taskStages, today, assignees, type Item } from './domain'

type Drag = { id: string; pointer: number; x: number; y: number; target: string; active: boolean }

function Person({
  current,
  change,
  label,
  disabled,
}: {
  current: string
  change: (s: string) => void
  label: string
  disabled: boolean
}) {
  return (
    <InlinePicker
      className="assignee"
      label={label}
      value={current}
      change={change}
      choices={assignees}
      disabled={disabled}
    >
      {current === 'Ambos' ? (
        <Users size={15} />
      ) : current === 'Sin asignar' ? (
        <UserRound size={16} />
      ) : (
        <span className={'person-mark ' + (current === 'Rafa' ? 'rafa' : '')}>{current[0]}</span>
      )}
      {current}
      <ChevronDown size={13} />
    </InlinePicker>
  )
}
export function Tasks({ items, all }: { items: Item[]; all: boolean }) {
  const { open, project, rows, save, busy, notify } = useApp()
  const [person, filter] = useState('Todos'),
    [searching, find] = useState(false),
    [query, search] = useState('')
  const [title, change] = useState(''),
    [assigned, assign] = useState(assignees[0]),
    [date, schedule] = useState(''),
    [editing, edit] = useState(false)
  const [drag, move] = useState<Drag>()
  const input = useRef<HTMLInputElement>(null)
  const fresh = useRef(blank('task', project.id))
  const tasks = items.filter((i) => i.kind === 'task')
  const filtered = tasks
    .filter(
      (t) =>
        (person === 'Todos' || (t.person || assignees[0]) === person) &&
        clean([t.title, t.notes].join(' ')).includes(clean(query.trim())),
    )
    .sort(
      (a, b) =>
        (a.date || 'z').localeCompare(b.date || 'z') ||
        (a.hour || '').localeCompare(b.hour || '') ||
        b.time - a.time,
    )
  const counts = tasks.filter((t) => t.done).length
  const rightNow = today(project.zone)
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim() || busy) return
    const task = { ...fresh.current, title: title.trim(), person: assigned, date }
    if (await save([setStage(task, taskStages[0])], false)) {
      fresh.current = blank('task', project.id)
      change('')
      schedule('')
      edit(false)
      input.current?.blur()
      if (person !== 'Todos' && person !== assigned) filter('Todos')
      search('')
      find(false)
    }
  }
  async function update(item: Item, change: Partial<Item>) {
    if (busy) return
    if (await save([{ ...item, ...change }], false)) {
      if (!change.status && person !== 'Todos' && change.person !== person) notify('Responsable actualizado')
    }
  }
  function changeStage(item: Item, target: string) {
    if (taskStages.includes(target) && stageOf(item) !== target) void update(item, setStage(item, target))
  }
  function begin(e: PointerEvent<HTMLSpanElement>, item: Item) {
    if (busy || drag || !e.isPrimary || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    move({ id: item.id, pointer: e.pointerId, x: e.clientX, y: e.clientY, target: '', active: false })
  }
  function hit(x: number, y: number) {
    return document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-lane]')?.dataset.lane || ''
  }
  function track(e: PointerEvent<HTMLSpanElement>) {
    if (drag?.pointer !== e.pointerId) return
    if (!drag.active && Math.hypot(drag.x - e.clientX, drag.y - e.clientY) < 5) return
    move({ ...drag, x: e.clientX, y: e.clientY, active: true, target: hit(e.clientX, e.clientY) })
  }
  function end(e: PointerEvent<HTMLSpanElement>, item: Item) {
    if (drag?.pointer !== e.pointerId) return
    move(undefined)
    if (drag.active) changeStage(item, hit(e.clientX, e.clientY))
  }
  useEffect(() => {
    if (!drag) return
    const cancel = (e: KeyboardEvent) => {
      if (e.key === 'Escape') move(undefined)
    }
    window.addEventListener('keydown', cancel)
    return () => window.removeEventListener('keydown', cancel)
  }, [!!drag])
  return (
    <section className="task-view">
      <div className="line task-toolbar">
        <div className="task-overview" aria-live="polite">
          <small>
            {counts} de {tasks.length} completadas
          </small>
          {tasks.length > 0 && <progress aria-label="Tareas completadas" max={tasks.length} value={counts} />}
        </div>
        <div className="line">
          <InlinePicker
            className="people-filter"
            label="Filtrar por responsable"
            choices={['Todos', ...assignees]}
            value={person}
            change={(v) => {
              filter(v)
              if (!editing) assign(v === 'Todos' ? assignees[0] : v)
            }}
          >
            {person}
            <ChevronDown size={14} />
          </InlinePicker>
          <button
            className="plain-icon"
            aria-label="Buscar tareas"
            aria-expanded={searching}
            onClick={() => {
              search('')
              find(!searching)
            }}
          >
            {searching ? <X size={18} /> : <Search size={18} />}
          </button>
        </div>
      </div>
      {searching && (
        <label className="search">
          <Search size={16} />
          <input
            autoFocus
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="Buscar tareas"
          />
        </label>
      )}
      <form className={'quick-task' + (editing ? ' editing' : '')} onSubmit={submit}>
        <div className="line">
          <Plus size={19} />
          <input
            id="quick-task"
            aria-label="Nueva tarea"
            placeholder="Añadir una tarea"
            autoComplete="off"
            enterKeyHint="done"
            value={title}
            onFocus={() => edit(true)}
            onChange={(e) => change(e.target.value)}
          />
          {editing && (
            <button
              type="submit"
              className="send-task"
              aria-label="Guardar tarea"
              disabled={!title.trim() || busy}
            >
              <ArrowUp size={19} />
            </button>
          )}
        </div>
        {editing && (
          <div className="line task-meta">
            <Person
              current={assigned}
              change={assign}
              label="Responsable de la nueva tarea"
              disabled={busy}
            />
            <label className="date-pick">
              <Calendar size={15} />
              {date ? (date === rightNow ? 'Hoy' : dateText(date)) : 'Fecha'}
              <input
                type="date"
                aria-label="Fecha de la nueva tarea"
                value={date}
                onChange={(e) => schedule(e.target.value)}
                onClick={(e) => {
                  if (e.currentTarget.showPicker) {
                    e.preventDefault()
                    e.currentTarget.showPicker()
                  }
                }}
              />
            </label>
            <button
              type="button"
              className="plain-icon"
              aria-label="Cancelar tarea"
              onClick={() => {
                edit(false)
                change('')
                schedule('')
              }}
            >
              <X size={16} />
            </button>
          </div>
        )}
      </form>
      {!filtered.length && (
        <div className="quiet">
          <h2>{tasks.length ? 'Sin coincidencias' : '¿Qué falta por hacer?'}</h2>
          <p>
            {tasks.length
              ? 'Cambia de responsable o ajusta la búsqueda.'
              : 'Escribe una tarea arriba y elige quién se encarga.'}
          </p>
        </div>
      )}
      {!!filtered.length && (
        <>
          <div className={'lanes' + (drag?.active ? ' dragging' : '')}>
            {taskStages.map((stage, n) => {
              const group = filtered.filter((t) => stageOf(t) === stage)
              return (
                <section
                  key={stage}
                  className={
                    'lane' + (!group.length ? ' vacant' : '') + (drag?.target === stage ? ' over' : '')
                  }
                  data-lane={stage}
                >
                  <h3>
                    <i className="stage-dot" />
                    {['Por hacer', 'En curso', 'Hechas'][n]} <span>{group.length}</span>
                  </h3>
                  {group.map((item) => {
                    const link = rows.find((i) => i.id === item.related)
                    const detail = [all && rows.find((p) => p.id === item.project)?.title, link?.title]
                      .filter(Boolean)
                      .join(' · ')
                    return (
                      <article
                        className={'ticket' + (drag?.active && drag.id === item.id ? ' moving' : '')}
                        key={item.id}
                      >
                        <div className="ticket-top">
                          <button className="ticket-title" onClick={() => open(item)}>
                            <strong className={item.done ? 'strike' : ''}>{item.title}</strong>
                            {detail && <small>{detail}</small>}
                            {item.date && (
                              <small className={!item.done && item.date < rightNow ? 'danger' : ''}>
                                {item.date === rightNow
                                  ? 'Hoy'
                                  : (!item.done && item.date < rightNow ? 'Vencida · ' : '') +
                                    dateText(item.date)}
                                {item.hour && ' · ' + item.hour}
                              </small>
                            )}
                          </button>
                          <span
                            className="grip"
                            title="Arrastrar para cambiar de estado"
                            aria-hidden="true"
                            onPointerDown={(e) => begin(e, item)}
                            onPointerMove={track}
                            onPointerUp={(e) => end(e, item)}
                            onPointerCancel={() => move(undefined)}
                            onLostPointerCapture={() => move(undefined)}
                            onContextMenu={(e) => e.preventDefault()}
                          >
                            <GripVertical size={19} />
                          </span>
                        </div>
                        <div className="line ticket-controls">
                          <Person
                            current={item.person || assignees[0]}
                            label={'Responsable de ' + item.title}
                            change={(person) => update(item, { person })}
                            disabled={busy}
                          />
                          <InlinePicker
                            className="stage-pick"
                            label={'Estado de ' + item.title}
                            value={stage}
                            choices={taskStages}
                            change={(v) => changeStage(item, v)}
                            disabled={busy}
                          >
                            {item.done && <Check size={14} />}
                            {stage}
                            <ChevronDown size={13} />
                          </InlinePicker>
                        </div>
                      </article>
                    )
                  })}
                </section>
              )
            })}
          </div>
        </>
      )}
      {drag?.active && (
        <>
          <div className="drop-targets">
            {taskStages.map((stage) => (
              <div key={stage} data-lane={stage} className={drag.target === stage ? 'over' : ''}>
                {stage}
              </div>
            ))}
          </div>
          <span
            className="drag-title"
            aria-hidden="true"
            style={{
              top: Math.max(6, drag.y - 60),
              left: Math.max(8, Math.min(innerWidth - 198, drag.x - 95)),
            }}
          >
            {tasks.find((t) => t.id === drag.id)?.title}
          </span>
        </>
      )}
    </section>
  )
}
