import { useState, type FormEvent } from 'react'
import { Check, ChevronDown, ListPlus, Pencil, Plus, Trash2, Users } from 'lucide-react'
import { clean, getPlan, seats, uid, type Item, money } from './domain'
import { useApp, Row, Filter, Head, InlinePicker } from './ui'

const attendance = ['Por confirmar', 'Confirmado', 'No asistirá']
export function Guests() {
  const { list, project, create, open, save, busy, tab, nav } = useApp()
  const lists = project.guestLists || []
  const active = lists.find((g) => g.id === tab)
  const [editing, setEditing] = useState(''),
    [title, name] = useState(''),
    [issue, alert] = useState('')
  const [q, search] = useState(''),
    [filter, choose] = useState('Todos'),
    [multi, select] = useState(false),
    [picked, pick] = useState<string[]>([])
  const [destination, toList] = useState('')
  const guests = list.filter((i) => i.kind === 'guest')
  const chairs = seats(getPlan(list, project))
  const spot = (g: Item) => chairs.find((c) => c.guest === g.id)
  const known = new Set(lists.map((l) => l.id))
  const unlisted = (g: Item) => !g.guestList || !known.has(g.guestList)
  const members = guests.filter((g) =>
    active ? g.guestList === active.id : tab === 'none' ? unlisted(g) : true,
  )
  const results = members
    .filter(
      (g) =>
        (filter === 'Todos' || (filter === 'Sin asiento' ? !spot(g) : g.status === filter)) &&
        clean(
          [
            g.title,
            g.group,
            g.notes,
            g.person,
            spot(g)?.table.name,
            lists.find((l) => l.id === g.guestList)?.title,
          ].join(' '),
        ).includes(clean(q.trim())),
    )
    .sort((a, b) => a.title.localeCompare(b.title, 'es', { numeric: true }))
  const groups = [{ id: '', title: 'Sin lista' }, ...lists]
  function switchList(id: string) {
    nav('Invitados', id)
    toList('')
    setEditing('')
    choose('Todos')
    search('')
    select(false)
    pick([])
    alert('')
  }
  function edit(id: string) {
    alert('')
    setEditing(id)
    let n = 0
    while (lists.some((l) => clean(l.title) === clean(proposal(n)))) n++
    name(id === 'new' ? proposal(n) : active?.title || '')
  }
  function proposal(n: number) {
    return 'Lista ' + (n < 26 ? String.fromCharCode(65 + n) : n + 1)
  }
  async function update(e: FormEvent) {
    e.preventDefault()
    const next = title.trim()
    if (!next || lists.some((l) => l.id !== editing && clean(l.title.trim()) === clean(next)))
      return alert('Escribe un nombre distinto para esta lista.')
    const id = editing === 'new' ? uid() : editing
    const guestLists =
      editing === 'new'
        ? [...lists, { id, title: next }]
        : lists.map((g) => (g.id === id ? { id, title: next } : g))
    if (await save([{ ...project, guestLists }], false)) switchList(id)
  }
  async function move(v: Partial<Item>) {
    const selected = guests.filter((g) => picked.includes(g.id))
    if (!selected.length) return
    if (
      await save(
        selected.map((g) => ({ ...g, ...v })),
        false,
      )
    ) {
      pick([])
      select(false)
      if ('guestList' in v) switchList(v.guestList || 'none')
    }
  }
  return (
    <div className="content guest-book">
      <div className="line guest-heading">
        <InlinePicker
          label="Lista de invitados"
          className="list-title"
          value={active?.id || (tab === 'none' ? 'none' : '')}
          choices={[{ id: '', title: 'Todos los invitados' }, ...lists, { id: 'none', title: 'Sin lista' }]}
          change={switchList}
        >
          <strong>{active?.title || (tab === 'none' ? 'Sin lista' : 'Todos los invitados')}</strong>
          <ChevronDown size={17} />
        </InlinePicker>
        {active && (
          <button aria-label="Renombrar lista" className="plain-icon" onClick={() => edit(active.id)}>
            <Pencil size={18} />
          </button>
        )}
        <button className="link" disabled={busy} onClick={() => edit('new')}>
          <ListPlus size={18} />
          Nueva lista
        </button>
      </div>
      {editing && (
        <form className="list-editor" onSubmit={update}>
          <label>
            {editing === 'new' ? 'Nombre de la lista' : 'Nuevo nombre de la lista'}
            <input
              autoFocus
              onFocus={(e) => e.target.select()}
              value={title}
              onChange={(e) => name(e.target.value)}
              maxLength={70}
              required
            />
          </label>
          <div className="line">
            {editing !== 'new' && !members.length && (
              <button
                type="button"
                className="link danger"
                aria-label="Eliminar lista vacía"
                disabled={busy}
                onClick={async () => {
                  if (
                    confirm('¿Eliminar esta lista vacía?') &&
                    (await save([{ ...project, guestLists: lists.filter((l) => l.id !== editing) }], false))
                  )
                    switchList('')
                }}
              >
                <Trash2 />
              </button>
            )}
            <button type="button" className="link" onClick={() => setEditing('')}>
              Cancelar
            </button>
            <button className="primary" disabled={busy}>
              {editing === 'new' ? 'Crear lista' : 'Guardar nombre'}
            </button>
          </div>
          {issue && (
            <small role="alert" className="danger">
              {issue}
            </small>
          )}
        </form>
      )}
      <div className="line light-info">
        <small>
          {members.length} {members.length === 1 ? 'persona' : 'personas'} ·{' '}
          {members.filter((g) => g.status === 'Confirmado').length}{' '}
          {members.filter((g) => g.status === 'Confirmado').length === 1 ? 'confirmación' : 'confirmaciones'}
        </small>
        {!editing && (
          <button className="link" onClick={() => create('guest', { guestList: active?.id || '' })}>
            <Plus size={17} />
            Invitado
          </button>
        )}
      </div>
      {!!members.length && (
        <>
          <Filter q={q} set={search} hint="Nombre, lista, grupo o mesa" />
          <div className="line group-actions">
            <InlinePicker
              label="Filtrar asistencia"
              choices={['Todos', ...attendance, 'Sin asiento']}
              value={filter}
              change={choose}
            >
              {filter === 'Todos' ? 'Asistencia' : filter}
              <ChevronDown size={15} />
            </InlinePicker>
            <button
              className="link"
              onClick={() => {
                pick([])
                toList('')
                select(!multi)
              }}
            >
              {multi ? 'Cancelar selección' : 'Seleccionar'}
            </button>
          </div>
        </>
      )}
      {multi && (
        <div className="batch-bar">
          <div className="line">
            <b>{picked.length} seleccionados</b>
            <button className="link" onClick={() => pick(results.slice(0, 250).map((g) => g.id))}>
              {results.length > 250 ? 'Primeros 250' : 'Seleccionar todos'}
            </button>
          </div>
          <div className="line">
            {destination ? (
              <button
                className="link"
                disabled={!picked.length || busy}
                onClick={() => move({ guestList: destination })}
              >
                Mover a {lists.find((l) => l.id === destination)?.title}
              </button>
            ) : (
              <InlinePicker
                className="move-list"
                label="Mover a lista"
                choices={[{ id: 'choose', title: 'Elegir lista' }, ...groups]}
                value="choose"
                change={(guestList) => {
                  if (guestList !== 'choose') void move({ guestList })
                }}
                disabled={!picked.length || busy}
              >
                Mover a lista
                <ChevronDown size={16} />
              </InlinePicker>
            )}
            <button
              className="link"
              disabled={!picked.length || busy}
              onClick={() => move({ excluded: true })}
            >
              Sin impacto financiero
            </button>
          </div>
        </div>
      )}
      <div className="ledger people">
        {results.map((g) => {
          const seat = spot(g)
          const info = [
            !active && lists.find((l) => l.id === g.guestList)?.title,
            g.group,
            g.person,
            seat ? seat.table.name + ' · silla ' + (seat.index + 1) : 'Sin asiento',
          ]
            .filter(Boolean)
            .join(' · ')
          return (
            <div key={g.id} className="line guest-line">
              <button
                className="line grow left"
                aria-pressed={multi ? picked.includes(g.id) : undefined}
                onClick={() =>
                  multi
                    ? pick(
                        picked.includes(g.id)
                          ? picked.filter((id) => id !== g.id)
                          : picked.length < 250
                            ? [...picked, g.id]
                            : picked,
                      )
                    : open(g)
                }
              >
                {multi ? (
                  <span className={'check ' + (picked.includes(g.id) ? 'done' : '')}>
                    {picked.includes(g.id) && <Check size={16} />}
                  </span>
                ) : (
                  <span className="initial">
                    {g.title
                      .split(' ')
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((n) => n[0])
                      .join('')
                      .toUpperCase()}
                  </span>
                )}
                <span className="grow">
                  <strong>{g.title}</strong>
                  <small>{info}</small>
                </span>
              </button>
              {!multi && (
                <InlinePicker
                  label={'Asistencia de ' + g.title}
                  className={'attendance ' + (g.status === 'Confirmado' ? 'yes' : '')}
                  choices={attendance}
                  value={g.status || attendance[0]}
                  disabled={busy}
                  change={(status) => save([{ ...g, status }], false)}
                >
                  {g.status || attendance[0]}
                  <ChevronDown size={14} />
                </InlinePicker>
              )}
            </div>
          )
        })}
      </div>
      {!results.length && (
        <div className="quiet">
          <Users />
          <h2>{members.length ? 'Sin resultados' : 'Lista vacía'}</h2>
          {active && !members.length && guests.length > 0 ? (
            <button
              className="link"
              onClick={() => {
                switchList('')
                toList(active.id)
                select(true)
              }}
            >
              Elegir invitados existentes
            </button>
          ) : (
            <p>
              {members.length
                ? 'Prueba con otro nombre o filtro.'
                : 'Agrega a la primera persona para empezar.'}
            </p>
          )}
        </div>
      )}
      <details className="fold guest-cost">
        <summary>Costos por persona</summary>
        <Head title="Servicios" action="+ Servicio" click={() => create('rate')} />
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
      </details>
    </div>
  )
}
