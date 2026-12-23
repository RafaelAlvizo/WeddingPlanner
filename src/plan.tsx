import { useEffect, useRef, useState, type PointerEvent } from 'react'
import {
  ArrowLeft,
  Sun,
  Moon,
  Copy,
  ZoomIn,
  ZoomOut,
  Maximize,
  Undo,
  Redo,
  Plus,
  Trash2,
  Users,
  Map as MapIcon,
  Download,
  ArrowUp,
  ArrowDown,
  Check,
  Pause,
  Play,
} from 'lucide-react'
import { assign, blank, clean, getPlan, seats, uid, type Item, type Shape, type Seat } from './domain'
import { useApp, Empty, Field, Filter, Select, Toggle, Sheet, Seg, Uploads, Row, useAsset } from './ui'
import { message, saveBlob } from './client'
const library: Record<string, [number, number, string]> = {
  'Mesa redonda': [1.8, 1.8, '#fffdf9'],
  'Mesa cuadrada': [1.8, 1.8, '#fffdf9'],
  'Mesa rectangular': [2.4, 1, '#fffdf9'],
  'Mesa de novios': [4, 1, '#fffdfa'],
  'Mesa especial': [2, 1, '#faf2de'],
  Silla: [0.48, 0.48, '#e7cf95'],
  'Cabina DJ': [2, 1, '#1f3d33'],
  Pista: [6, 6, '#292a28'],
  Luz: [4, 4, '#ffcb74'],
  Foco: [3, 5, '#ffdf96'],
  Guirnalda: [6, 0.35, '#ffe19f'],
  Pasto: [6, 4, '#a9c398'],
  Piso: [5, 3, '#e7dac2'],
  Pasillo: [2, 6, '#c5baa9'],
  Obstáculo: [1, 1, '#9d8570'],
  Área: [3, 2, '#dbceaf'],
  Polígono: [4, 4, '#b3c8af'],
  Texto: [3, 1, '#1f3d33'],
}
const round = (v: number) => Math.round(v * 100) / 100
const table = (t: Shape) => t.type.startsWith('Mesa')
const light = (t: Shape) => ['Luz', 'Foco', 'Guirnalda'].includes(t.type)
const resize = (count: number, prev: Seat[] = []) =>
  Array.from({ length: Math.min(200, Math.max(0, count)) }, (_, i) => prev[i] || { guest: '' })
function seatPoint(t: Shape, i: number) {
  const n = t.seats.length,
    a = (i * 2 * Math.PI) / n - Math.PI / 2
  if (t.round) return { x: Math.cos(a) * (t.w / 2 + 0.34), y: Math.sin(a) * (t.h / 2 + 0.34) }
  const w = t.w + 0.65,
    h = t.h + 0.65,
    s = ((i + 0.5) * 2 * (w + h)) / n
  if (s < w) return { x: s - w / 2, y: -h / 2 }
  if (s < w + h) return { x: w / 2, y: s - w - h / 2 }
  if (s < 2 * w + h) return { x: w / 2 - (s - w - h), y: h / 2 }
  return { x: -w / 2, y: h / 2 - (s - 2 * w - h) }
}
type ViewProps = {
  plan: Item
  guests: Item[]
  names?: boolean
  night?: boolean
  paused?: boolean
  selected?: string[]
  grid?: boolean
  scale?: boolean
  numbers?: boolean
  hideBg?: boolean
  exportTitle?: string
  legend?: boolean
  zoom?: number
  pan?: number[]
  start?: (e: PointerEvent<SVGSVGElement>) => void
  move?: (e: PointerEvent<SVGSVGElement>) => void
  end?: (e: PointerEvent<SVGSVGElement>) => void
  wheel?: (n: number) => void
  points?: number[][]
}
export function PlanView({
  plan,
  guests,
  names = false,
  night,
  paused,
  selected = [],
  grid = true,
  scale = true,
  numbers = true,
  hideBg,
  exportTitle,
  legend,
  zoom = 1,
  pan = [0, 0],
  start,
  move,
  end,
  wheel,
  points,
}: ViewProps) {
  const w = plan.width || 20,
    h = plan.height || 20,
    src = useAsset(plan.files?.[0]),
    pad = 1.1,
    fg = night ? '#fff3dc' : '#1f3d33'
  const width = (w + pad * 2) / zoom,
    height = (h + pad * 2 + (legend ? 1 : 0) + (exportTitle ? 1 : 0)) / zoom
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className="plot"
      viewBox={[
        w / 2 - width / 2 + pan[0],
        h / 2 - height / 2 + pan[1] + (legend ? 0.5 : 0) - (exportTitle ? 0.5 : 0),
        width,
        height,
      ].join(' ')}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onWheel={(e) => wheel?.(e.deltaY > 0 ? -0.15 : 0.15)}
    >
      <defs>
        <pattern id="grid" width="1" height="1" patternUnits="userSpaceOnUse">
          <path d="M0 1V0H1" fill="none" stroke={fg} strokeWidth=".028" opacity=".22" />
        </pattern>
        {plan.objects?.map((t) =>
          light(t) ? (
            <radialGradient key={t.id} id={'glow' + t.id}>
              <stop stopColor={t.color} />
              <stop offset="1" stopColor={t.color} stopOpacity="0" />
            </radialGradient>
          ) : (
            <pattern key={t.id} id={'pattern' + t.id} width="2" height="2" patternUnits="userSpaceOnUse">
              <rect width="2" height="2" fill={t.alt} />
              <path fill={t.color} d="M0 0H1V1H0ZM1 1H2V2H1Z" />
            </pattern>
          ),
        )}
      </defs>
      <rect x={-1000} y={-1000} width={2000} height={2000} fill={night ? '#151f1c' : '#f7f3e9'} />
      <polygon
        points={plan.polygon || '0,0 ' + w + ',0 ' + w + ',' + h + ' 0,' + h}
        fill={night ? '#263831' : plan.background || '#f3efdf'}
        stroke={fg}
        strokeWidth={0.07}
      />
      {src && !hideBg && !plan.bgHide && (
        <image
          href={src}
          x={0}
          y={0}
          width={plan.bgWidth || w}
          opacity={plan.opacity ?? 0.55}
          transform={'rotate(' + (plan.bgAngle || 0) + ' ' + w / 2 + ' ' + h / 2 + ')'}
        />
      )}
      {grid && <rect width={w} height={h} fill="url(#grid)" />}
      {exportTitle && (
        <text x={w / 2} y={-1} textAnchor="middle" fill={fg} fontSize=".7">
          {exportTitle}
        </text>
      )}
      {plan.objects?.map((t) => {
        const fill = t.pattern ? 'url(#pattern' + t.id + ')' : t.color
        const text = t.type === 'Cabina DJ' ? '#fff' : t.type === 'Texto' ? t.color : '#182f28'
        return (
          <g
            key={t.id}
            data-id={t.id}
            transform={'translate(' + t.x + ' ' + t.y + ') rotate(' + t.angle + ')'}
            style={{ cursor: start ? 'move' : 'default' }}
          >
            {light(t) ? (
              <g
                opacity={t.intensity}
                className={
                  !paused && t.effect === 'Pulso' ? 'pulse' : !paused && t.effect === 'Suave' ? 'soft' : ''
                }
              >
                {t.type === 'Guirnalda' ? (
                  Array.from({ length: Math.ceil(t.w * 2) }, (_, i) => (
                    <g key={i}>
                      <circle cx={-t.w / 2 + i * 0.5} r=".56" fill={'url(#glow' + t.id + ')'} />
                      <circle cx={-t.w / 2 + i * 0.5} r=".09" fill={t.color} />
                    </g>
                  ))
                ) : t.type === 'Foco' ? (
                  <path
                    d={'M0 ' + -t.h / 2 + ' L' + t.w / 2 + ' ' + t.h / 2 + ' H' + -t.w / 2 + 'Z'}
                    fill={t.color}
                    opacity=".55"
                  />
                ) : (
                  <ellipse rx={t.w / 2} ry={t.h / 2} fill={'url(#glow' + t.id + ')'} />
                )}
                <circle r=".15" fill={t.color} stroke="#9a762c" strokeWidth=".03" />
              </g>
            ) : t.type === 'Polígono' ? (
              <polygon points={t.points || '-2,1 0,-2 2,1'} fill={fill} />
            ) : t.type === 'Texto' ? null : t.round ? (
              <ellipse
                rx={t.w / 2}
                ry={t.h / 2}
                fill={t.type === 'Silla' && t.seats[0]?.guest ? '#b08d57' : fill}
                stroke="#1f3d33"
                strokeWidth=".05"
              />
            ) : (
              <rect
                x={-t.w / 2}
                y={-t.h / 2}
                width={t.w}
                height={t.h}
                rx={t.type === 'Pista' ? 0 : 0.15}
                fill={fill}
                stroke="#1f3d33"
                strokeWidth=".04"
              />
            )}
            {t.seats.map((seat, i) => {
              const pt = seatPoint(t, i),
                guest = guests.find((g) => g.id === seat.guest)
              return (
                <g
                  key={i}
                  transform={
                    'translate(' +
                    (t.type === 'Silla' ? 0 : (seat.x ?? pt.x)) +
                    ' ' +
                    (t.type === 'Silla' ? 0 : (seat.y ?? pt.y)) +
                    ') rotate(' +
                    (seat.angle || 0) +
                    ')'
                  }
                >
                  {t.type !== 'Silla' && (
                    <circle
                      r=".19"
                      stroke="#846331"
                      strokeWidth=".035"
                      fill={seat.guest ? '#b08d57' : '#fffdf9'}
                    />
                  )}
                  <text fontSize=".2" textAnchor="middle" y=".065" fill="#25362c">
                    {numbers && (seat.label || i + 1)}
                  </text>
                  {names && guest && (
                    <text textAnchor="middle" fontSize=".24" y=".43" fill={fg}>
                      {guest.title}
                    </text>
                  )}
                </g>
              )
            })}
            {!light(t) && t.type !== 'Silla' && (
              <text
                textAnchor="middle"
                fontSize={
                  t.type === 'Texto' ? t.h * 0.65 : Math.min(0.42, (t.w * 1.65) / Math.max(t.name.length, 1))
                }
                y={t.type === 'Pista' ? t.h / 2 + 0.45 : 0.12}
                fill={t.type === 'Pista' ? fg : text}
              >
                {table(t) && !numbers ? '' : t.name}
              </text>
            )}
            {selected.includes(t.id) && (
              <rect
                pointerEvents="none"
                x={-t.w / 2 - (table(t) ? 0.67 : 0.12)}
                y={-t.h / 2 - (table(t) ? 0.67 : 0.12)}
                width={t.w + (table(t) ? 1.34 : 0.24)}
                height={t.h + (table(t) ? 1.34 : 0.24)}
                fill="none"
                stroke="#c48b28"
                strokeWidth=".09"
                strokeDasharray=".25 .12"
              />
            )}
          </g>
        )
      })}
      {points?.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r=".18" fill="#b34a28" />
      ))}
      {scale && (
        <g fill={fg}>
          <path d={'M0 ' + (h + 0.4) + 'h2'} stroke={fg} strokeWidth=".08" />
          <text x={2.25} y={h + 0.5} fontSize=".4">
            2 m
          </text>
        </g>
      )}
      {legend && (
        <text x="0" y={h + 1.5} fontSize=".4" fill={fg}>
          Dorado · asiento ocupado / Marfil · asiento libre
        </text>
      )}
    </svg>
  )
}
async function exportPlan(svg: SVGSVGElement, title: string, pdf: boolean) {
  const copy = svg.cloneNode(true) as SVGSVGElement,
    [, , w, h] = copy.getAttribute('viewBox')!.split(' ').map(Number)
  for (const image of copy.querySelectorAll('image')) {
    const b = await (await fetch(image.getAttribute('href')!)).blob()
    const data = await new Promise<string>((r) => {
      const rd = new FileReader()
      rd.onload = () => r(String(rd.result))
      rd.readAsDataURL(b)
    })
    image.setAttribute('href', data)
  }
  const canvas = document.createElement('canvas'),
    factor = 4096 / Math.max(w, h)
  canvas.width = Math.round(w * factor)
  canvas.height = Math.round(h * factor)
  copy.setAttribute('width', String(canvas.width))
  copy.setAttribute('height', String(canvas.height))
  const img = new Image(),
    url = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }),
    )
  try {
    img.src = url
    await img.decode()
    canvas.getContext('2d')!.drawImage(img, 0, 0)
  } finally {
    URL.revokeObjectURL(url)
  }
  if (pdf) {
    const { jsPDF } = await import('jspdf')
    const doc = new jsPDF({ orientation: w > h ? 'landscape' : 'portrait' })
    const fit = Math.min(190 / Math.min(w, h), 277 / Math.max(w, h))
    doc.addImage(canvas, 'PNG', 10, 10, w * fit, h * fit)
    doc.save(title + '.pdf')
  } else canvas.toBlob((b) => b && saveBlob(b, title + '.png'))
}
function Assign({
  plan,
  t,
  commit,
  close,
  guests,
}: {
  plan: Item
  t: Shape
  commit: (v: Item) => void
  close: () => void
  guests: Item[]
}) {
  const [q, search] = useState(''),
    [filter, choose] = useState('Sin asiento'),
    [picked, pick] = useState<string[]>([]),
    [more, add] = useState(0)
  const { project } = useApp()
  const guestList = (g: Item) => project.guestLists?.find((l) => l.id === g.guestList)?.title
  const free = t.seats.filter((s) => !s.guest).length + more
  const available = guests.filter(
    (g) =>
      clean([g.title, g.group, guestList(g)].join(' ')).includes(clean(q.trim())) &&
      (filter === 'Todos' ||
        (filter === 'Confirmados' && g.status === 'Confirmado') ||
        (filter === 'Sin asiento' && !seats(plan).some((s) => s.guest === g.id))),
  )
  return (
    <Sheet title="Asignar invitados" close={close}>
      <div className="stack">
        <div className="notice">
          {picked.length} de {free} seleccionados · {t.name}
        </div>
        <Filter q={q} set={search} hint="Nombre, lista o grupo" />
        <Seg chips values={['Sin asiento', 'Confirmados', 'Todos']} value={filter} set={choose} />
        <div className="card">
          {available.map((g) => (
            <Row
              key={g.id}
              title={g.title}
              info={[guestList(g), g.status].filter(Boolean).join(' · ')}
              end={picked.includes(g.id) ? <Check /> : false}
              onClick={() =>
                pick(
                  picked.includes(g.id)
                    ? picked.filter((id) => id !== g.id)
                    : picked.length < free
                      ? [...picked, g.id]
                      : picked,
                )
              }
            />
          ))}
        </div>
        {!available.length && <small>No hay invitados disponibles con este filtro.</small>}
        <div className="actions">
          <button
            className="primary"
            disabled={!picked.length && !more}
            onClick={() => {
              const copy = structuredClone(plan)
              const obj = copy.objects!.find((x) => x.id === t.id)!
              obj.seats = resize(t.seats.length + more, obj.seats)
              assign(copy, t.id, picked)
              commit(copy)
              close()
            }}
          >
            Asignar {picked.length}
          </button>
          {table(t) && (
            <button className="btn" disabled={t.seats.length + more >= 200} onClick={() => add(more + 1)}>
              <Plus />
              Agregar silla
            </button>
          )}
        </div>
      </div>
    </Sheet>
  )
}
export function Planner() {
  const { list, project, nav, save, busy, show } = useApp()
  const plans = list.filter((i) => i.kind === 'plan'),
    active = getPlan(plans, project)
  const { tab } = useApp()
  const stored = plans.find((p) => p.id === tab) || active
  const [plan, update] = useState<Item | undefined>(stored),
    [sel, select] = useState<string[]>([]),
    [zoom, magnify] = useState(1),
    [pan, shift] = useState([0, 0]),
    [night, darken] = useState(false),
    [paused, pause] = useState(false),
    [edit, toggle] = useState(matchMedia('(min-width:900px)').matches),
    [modal, popup] = useState(''),
    [title, rename] = useState(''),
    [names, label] = useState(false),
    [grid, lines] = useState(true),
    [snap, lock] = useState(false),
    [clear, empty] = useState(false),
    [width, w] = useState('20'),
    [height, h] = useState('20'),
    [multi, multiple] = useState(false),
    [points, mark] = useState<number[][]>([]),
    [mode, draw] = useState(''),
    [dirty, change] = useState(false),
    [issue, fail] = useState(''),
    [seat, chair] = useState(0),
    [numbers, number] = useState(true),
    [scale, ruler] = useState(true),
    [legend, key] = useState(true),
    [background, image] = useState(true),
    [pending, wait] = useState(false)
  const revision = useRef(0),
    back = useRef<Item[]>([]),
    forward = useRef<Item[]>([]),
    drag = useRef<{ x: number; y: number; pan: number[]; base: Item; id: string } | null>(null),
    preview = useRef<HTMLDivElement>(null),
    pointers = useRef(new Map<number, number[]>()),
    distance = useRef(0)
  const guests = list.filter((i) => i.kind === 'guest')
  const obj = plan?.objects?.find((t) => t.id === sel[0])
  const close = () => popup('')
  function commit(next: Item, record = true) {
    if (record && plan) {
      back.current = [...back.current.slice(-49), plan]
      forward.current = []
    }
    revision.current++
    update(next)
    change(true)
    fail('')
  }
  async function persist() {
    if (!plan || busy || !dirty) return
    const token = revision.current
    const ok = await save([plan], false)
    if (ok) {
      update((p) => (p ? { ...p, rev: plan.rev + 1 } : p))
      change(token !== revision.current)
    } else fail('Sin guardar')
  }
  useEffect(() => {
    if (!dirty || busy || issue || drag.current || pending) return
    const timer = setTimeout(persist, 650)
    return () => clearTimeout(timer)
  }, [plan, dirty, busy, issue, pending])
  useEffect(() => {
    if (!dirty && stored && stored.rev !== plan?.rev) update(stored)
  }, [stored?.rev])
  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault()
    }
    window.addEventListener('beforeunload', onLeave)
    return () => window.removeEventListener('beforeunload', onLeave)
  }, [dirty])
  function updateObject(fields: Partial<Shape>) {
    if (plan)
      commit({ ...plan, objects: plan.objects!.map((t) => (sel.includes(t.id) ? { ...t, ...fields } : t)) })
  }
  function insert(type: string, copy?: Shape) {
    if (!plan) return
    const [w, h, color] = library[type],
      n = plan.objects!.filter(table).length
    const item: Shape = copy
      ? {
          ...structuredClone(copy),
          id: uid(),
          x: copy.x + 1,
          y: copy.y + 1,
          name: copy.name + ' copia',
          seats: copy.seats.map((s) => ({ ...s, guest: '' })),
        }
      : {
          id: uid(),
          type,
          name:
            type.startsWith('Mesa') && !['Mesa de novios', 'Mesa especial'].includes(type)
              ? 'Mesa ' + (n + 1)
              : type === 'Cabina DJ'
                ? 'DJ'
                : type,
          x: plan.width! / 2,
          y: plan.height! / 2,
          w,
          h,
          color,
          angle: 0,
          alt: '#fffdf9',
          pattern: type === 'Pista',
          round: type === 'Mesa redonda' || type === 'Silla',
          intensity: 0.95,
          seats: resize(
            type === 'Silla' ? 1 : type.startsWith('Mesa') ? (type === 'Mesa de novios' ? 2 : 10) : 0,
          ),
        }
    commit({ ...plan, objects: [...plan.objects!, item] })
    select([item.id])
    toggle(true)
    close()
  }
  async function version() {
    const copy = modal === 'Duplicar versión' && plan
    const next = copy
      ? { ...structuredClone(copy), id: uid(), rev: 0, title: title.trim() || plan!.title + ' copia' }
      : blank('plan', project.id, {
          width: Number(width),
          height: Number(height),
          title: title.trim() || 'Jardín',
          objects: [],
        })
    if (clear) for (const t of next.objects!) t.seats = t.seats.map((s) => ({ ...s, guest: '' }))
    if (await save([next, { ...project, active: next.id }])) {
      update({ ...next, rev: 1 })
      change(false)
      close()
      nav('Plano', next.id)
    }
  }
  function alterZoom(n: number) {
    magnify((v) => Math.max(0.35, Math.min(8, v + n)))
  }
  function coords(e: PointerEvent<SVGSVGElement>) {
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse())
  }
  function start(e: PointerEvent<SVGSVGElement>) {
    if (!plan) return
    const p = coords(e)
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, [e.clientX, e.clientY])
    if (pointers.current.size > 1) {
      drag.current = null
      return
    }
    if (mode) {
      const list = [...points, [round(p.x), round(p.y)]]
      mark(list)
      if (mode === 'Calibrar' && list.length === 2) {
        const length = Math.hypot(list[1][0] - list[0][0], list[1][1] - list[0][1]),
          meters = Number(prompt('Distancia real en metros'))
        if (length && meters > 0)
          commit({ ...plan, bgWidth: ((plan.bgWidth || plan.width!) * meters) / length })
        draw('')
        mark([])
      }
      return
    }
    const id = (e.target as Element).closest('g[data-id]')?.getAttribute('data-id') || ''
    if (id && edit) {
      select(multi || e.shiftKey ? (sel.includes(id) ? sel.filter((i) => i !== id) : [...sel, id]) : [id])
      chair(0)
    } else select([])
    drag.current = { x: e.clientX, y: e.clientY, base: plan, pan, id: edit ? id : '' }
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    if (!pointers.current.has(e.pointerId)) return
    const prev = pointers.current.get(e.pointerId)!
    pointers.current.set(e.pointerId, [e.clientX, e.clientY])
    const matrix = e.currentTarget.getScreenCTM()!
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()],
        dist = Math.hypot(a[0] - b[0], a[1] - b[1])
      if (distance.current) alterZoom((dist - distance.current) / 110)
      distance.current = dist
      shift([pan[0] - (e.clientX - prev[0]) / matrix.a / 2, pan[1] - (e.clientY - prev[1]) / matrix.d / 2])
      return
    }
    const d = drag.current
    if (!d || mode) return
    const dx = (e.clientX - d.x) / matrix.a,
      dy = (e.clientY - d.y) / matrix.d
    if (!d.id) {
      shift([d.pan[0] - dx, d.pan[1] - dy])
      return
    }
    const fix = snap ? Math.round : round
    update({
      ...d.base,
      objects: d.base.objects!.map((t) =>
        sel.includes(t.id) && !t.locked ? { ...t, x: fix(t.x + dx), y: fix(t.y + dy) } : t,
      ),
    })
  }
  function end(e: PointerEvent<SVGSVGElement>) {
    pointers.current.delete(e.pointerId)
    distance.current = 0
    if (drag.current?.id && plan !== drag.current.base) {
      revision.current++
      back.current.push(drag.current.base)
      forward.current = []
      change(true)
    }
    drag.current = null
  }
  function undo(reverse = false) {
    const src = reverse ? forward : back,
      dest = reverse ? back : forward
    if (!plan || !src.current.length) return
    dest.current.push(plan)
    commit({ ...src.current.pop()!, rev: plan.rev }, false)
  }
  const numberField = (
    label: string,
    n: number,
    set: (n: number) => void,
    min = -1000,
    max = 1000,
    step = 0.01,
  ) => (
    <Field
      label={label}
      value={n}
      type="number"
      min={min}
      max={max}
      step={step}
      set={(v) => set(Math.max(min, Math.min(max, Number(v))))}
    />
  )
  const objects = plan?.objects || []
  const options = plan && (
    <div className="stack">
      <Field label="Título" value={plan.title} set={(title) => commit({ ...plan, title })} />
      <div className="grid2">
        {numberField('Ancho (m)', plan.width!, (width) => commit({ ...plan, width }), 0.5)}
        {numberField('Largo (m)', plan.height!, (height) => commit({ ...plan, height }), 0.5)}
      </div>
      <Field
        label="Fondo"
        type="color"
        value={plan.background || '#f3efdf'}
        set={(background) => commit({ ...plan, background })}
      />
      <Toggle label="Cuadrícula de 1 m" value={grid} set={lines} />
      <Toggle label="Ajustar a cuadrícula" value={snap} set={lock} />
      <Toggle label="Selección múltiple" value={multi} set={multiple} />
      <Toggle label="Mostrar nombres" value={names} set={label} />
      <details>
        <summary>Perímetro y referencia</summary>
        <div className="stack">
          <Field
            label="Vértices en metros · x,y x,y …"
            value={plan.polygon}
            set={(polygon) => commit({ ...plan, polygon })}
          />
          <button
            className="btn"
            onClick={() => {
              mark([])
              draw('Perímetro')
            }}
          >
            Trazar perímetro
          </button>
          <Uploads
            photoOnly
            files={plan.files}
            pending={wait}
            change={(files) => commit({ ...plan, files, bgWidth: undefined })}
          />
          {!!plan.files?.length && (
            <>
              <button
                className="btn"
                onClick={() => {
                  mark([])
                  draw('Calibrar')
                }}
              >
                {plan.bgWidth ? 'Calibrar' : 'Sin calibrar · marcar dos puntos'}
              </button>
              {numberField('Opacidad', plan.opacity ?? 0.55, (opacity) => commit({ ...plan, opacity }), 0, 1)}
              {numberField('Rotación', plan.bgAngle || 0, (bgAngle) => commit({ ...plan, bgAngle }))}
              <Toggle label="Ocultar" value={plan.bgHide} set={(bgHide) => commit({ ...plan, bgHide })} />
            </>
          )}
        </div>
      </details>
      <h3>Objetos</h3>
      {objects.map((t) => (
        <button
          key={t.id}
          className="btn"
          onClick={() => {
            select([t.id])
            chair(0)
          }}
        >
          {t.name}
        </button>
      ))}
    </div>
  )
  const properties = plan && obj && (
    <div className="stack">
      <div className="line">
        <h2>{obj.name}</h2>
        <button className="link" onClick={() => select([])}>
          Listo
        </button>
      </div>
      {sel.length > 1 ? (
        <div className="line">
          <button className="btn" onClick={() => updateObject({ x: obj.x })}>
            Alinear X
          </button>
          <button className="btn" onClick={() => updateObject({ y: obj.y })}>
            Alinear Y
          </button>
        </div>
      ) : (
        <Field label="Nombre" value={obj.name} set={(name) => updateObject({ name })} />
      )}
      <div className="grid2">
        {numberField(
          obj.round ? 'Diámetro (m)' : 'Ancho (m)',
          obj.w,
          (w) => updateObject(obj.round ? { w, h: w } : { w }),
          0.05,
        )}
        {!obj.round && numberField('Largo (m)', obj.h, (h) => updateObject({ h }), 0.05)}
        {numberField('Posición X', obj.x, (x) => updateObject({ x }))}
        {numberField('Posición Y', obj.y, (y) => updateObject({ y }))}
        {numberField('Rotación °', obj.angle, (angle) => updateObject({ angle }))}
        <Field label="Color" type="color" value={obj.color} set={(color) => updateObject({ color })} />
      </div>
      {obj.type === 'Polígono' && (
        <Field label="Vértices locales" value={obj.points} set={(points) => updateObject({ points })} />
      )}
      {light(obj) ? (
        <>
          {numberField('Intensidad', obj.intensity, (intensity) => updateObject({ intensity }), 0, 1)}
          <Seg
            values={['Fijo', 'Pulso', 'Suave']}
            value={obj.effect || 'Fijo'}
            set={(effect) => updateObject({ effect })}
          />
        </>
      ) : (
        <>
          <Toggle label="Forma circular" value={obj.round} set={(round) => updateObject({ round })} />
          <Toggle label="Ajedrez" value={obj.pattern} set={(pattern) => updateObject({ pattern })} />
          {obj.pattern && (
            <Field label="Alterno" type="color" value={obj.alt} set={(alt) => updateObject({ alt })} />
          )}
        </>
      )}
      <Toggle label="Bloquear posición" value={obj.locked} set={(locked) => updateObject({ locked })} />
      {table(obj) &&
        sel.length === 1 &&
        numberField(
          'Sillas',
          obj.seats.length,
          (n) => {
            if (
              n < obj.seats.filter((s) => s.guest).length &&
              !confirm('Las personas que no quepan quedarán sin asiento. ¿Continuar?')
            )
              return
            const kept = resize(n, obj.seats),
              left = obj.seats.slice(n).filter((s) => s.guest)
            for (const a of kept) if (!a.guest && left.length) kept[kept.indexOf(a)] = left.shift()!
            updateObject({ seats: kept })
            chair(0)
          },
          0,
          200,
          1,
        )}
      {!!obj.seats.length && sel.length === 1 && (
        <>
          <button className="primary" onClick={() => popup('Asignar')}>
            <Users />
            Asignar invitados · {obj.seats.filter((s) => s.guest).length} de {obj.seats.length}
          </button>
          {obj.seats.map((s, i) => (
            <Select
              key={i}
              label={'Silla ' + (i + 1)}
              value={s.guest}
              values={guests}
              none="Libre"
              set={(id) => {
                if (s.guest && id && !confirm('¿Intercambiar los asientos?')) return
                const copy = structuredClone(plan)
                assign(copy, obj.id, [id], i)
                commit(copy)
              }}
            />
          ))}
          {table(obj) && (
            <details>
              <summary>Ajustar silla</summary>
              {numberField('Número', seat + 1, (n) => chair(n - 1), 1, obj.seats.length, 1)}
              {(['x', 'y'] as const).map((axis) => (
                <div key={axis}>
                  {numberField(
                    'Desplazamiento ' + axis,
                    obj.seats[seat]?.[axis] ?? round(seatPoint(obj, seat)[axis]),
                    (v) =>
                      updateObject({
                        seats: obj.seats.map((s, i) => (i === seat ? { ...s, [axis]: v } : s)),
                      }),
                  )}
                </div>
              ))}
            </details>
          )}
        </>
      )}
      <div className="line wrap">
        <button className="btn" onClick={() => insert(obj.type, obj)}>
          <Copy />
          Duplicar
        </button>
        <button
          className="btn"
          onClick={() => commit({ ...plan, objects: [...objects.filter((t) => t !== obj), obj] })}
        >
          <ArrowUp />
          Frente
        </button>
        <button
          className="btn"
          onClick={() => commit({ ...plan, objects: [obj, ...objects.filter((t) => t !== obj)] })}
        >
          <ArrowDown />
          Fondo
        </button>
        <button
          className="btn danger"
          onClick={() => {
            if (confirm('¿Eliminar la selección y liberar sus asientos?')) {
              commit({ ...plan, objects: objects.filter((t) => !sel.includes(t.id)) })
              select([])
            }
          }}
        >
          <Trash2 />
          Eliminar
        </button>
      </div>
    </div>
  )
  return (
    <div className="planner" data-unsaved={dirty ? 'yes' : 'no'}>
      <div className="planbar">
        <button className="round" disabled={dirty} aria-label="Volver" onClick={() => nav('Proyecto')}>
          <ArrowLeft />
        </button>
        {plan && (
          <>
            <select
              aria-label="Versión"
              disabled={dirty}
              value={plan.id}
              onChange={(e) => nav('Plano', e.target.value)}
            >
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                  {active?.id === p.id ? ' · Activa' : ''}
                </option>
              ))}
            </select>
            <button
              className="link"
              onClick={() => {
                fail('')
                void persist()
              }}
            >
              {busy ? 'Guardando…' : issue ? 'Reintentar' : dirty ? 'Sin guardar' : 'Guardado'}
            </button>
            <button className="round" aria-label="Vista nocturna" onClick={() => darken(!night)}>
              {night ? <Sun /> : <Moon />}
            </button>
            <button className="round" aria-label="Pausar efectos" onClick={() => pause(!paused)}>
              {paused ? <Play /> : <Pause />}
            </button>
            <button
              className="btn"
              onClick={() => {
                rename(plan.title + ' copia')
                popup('Duplicar versión')
              }}
            >
              <Copy />
              Duplicar versión
            </button>
            <button
              className="btn"
              onClick={() => {
                rename(plan.title)
                popup('Exportar')
              }}
            >
              <Download />
              Exportar
            </button>
          </>
        )}
        <button
          className="btn"
          disabled={dirty}
          onClick={() => {
            rename('')
            popup('Nuevo plano')
          }}
        >
          <Plus />
          Versión
        </button>
        <button className="round" aria-label="Agregar" onClick={() => show('Agregar')}>
          <Plus />
        </button>
      </div>
      {!plan ? (
        <div className="content">
          <Empty
            title="Tu primer plano"
            icon={MapIcon}
            text="Empieza con las medidas de tu espacio en metros."
            button="Crear plano"
            click={() => popup('Nuevo plano')}
          />
        </div>
      ) : (
        <div className="planbody">
          <div className="stage">
            <div className="line wrap">
              <small>
                Asientos · {seats(plan).filter((v) => v.guest).length} de {seats(plan).length}
              </small>
              <button className="btn" onClick={() => toggle(!edit)}>
                {edit ? 'Solo consulta' : 'Editar'}
              </button>
              {edit && (
                <button className="primary" onClick={() => popup('Insertar')}>
                  <Plus />
                  Insertar
                </button>
              )}
            </div>
            {mode && (
              <div className="notice">
                {mode} · marca {mode === 'Calibrar' ? 'dos puntos' : 'los vértices'}{' '}
                <button
                  className="btn"
                  onClick={() => {
                    if (points.length >= 3)
                      commit({ ...plan, polygon: points.map((p) => p.join(',')).join(' ') })
                    mark([])
                    draw('')
                  }}
                >
                  Finalizar
                </button>
              </div>
            )}
            <PlanView
              {...{ plan, guests, names, night, paused, grid, zoom, pan, start, move, end, points }}
              selected={edit ? sel : []}
              wheel={alterZoom}
            />
            <div className="line plan-tools">
              {[ZoomOut, ZoomIn, Maximize, Undo, Redo].map((I, i) => (
                <button
                  className="round"
                  key={i}
                  aria-label={['Alejar', 'Acercar', 'Encuadrar', 'Deshacer', 'Rehacer'][i]}
                  onClick={() =>
                    [
                      () => alterZoom(-0.25),
                      () => alterZoom(0.25),
                      () => {
                        magnify(1)
                        shift([0, 0])
                      },
                      () => undo(),
                      () => undo(true),
                    ][i]()
                  }
                >
                  <I />
                </button>
              ))}
              <small>{Math.round(zoom * 100)}%</small>
            </div>
          </div>
          {edit && (
            <aside className="pane">
              {active?.id !== plan.id && (
                <button className="btn wide" onClick={() => save([{ ...project, active: plan.id }])}>
                  Hacer activa
                </button>
              )}
              {properties || options}
            </aside>
          )}
        </div>
      )}
      {modal === 'Asignar' && obj && plan ? (
        <Assign {...{ plan, guests, close, commit }} t={obj} />
      ) : (
        modal && (
          <Sheet title={modal} close={close}>
            <div className="stack">
              {modal === 'Insertar' ? (
                <div className="grid2">
                  {Object.keys(library).map((k) => (
                    <button className="btn" key={k} onClick={() => insert(k)}>
                      {k}
                    </button>
                  ))}
                </div>
              ) : (
                <>
                  <Field label="Título" value={title} set={rename} />
                  {modal === 'Exportar' && plan ? (
                    <>
                      <div ref={preview} className="export-preview">
                        <PlanView
                          {...{ plan, guests, names, night, grid, numbers, scale, legend }}
                          paused
                          hideBg={!background}
                          exportTitle={title}
                        />
                      </div>
                      <div className="grid2">
                        <Toggle label="Nombres" value={names} set={label} />
                        <Toggle label="Números" value={numbers} set={number} />
                        <Toggle label="Escala" value={scale} set={ruler} />
                        <Toggle label="Leyenda" value={legend} set={key} />
                        <Toggle label="Fondo" value={background} set={image} />
                      </div>
                      <div className="line">
                        {['PNG', 'PDF'].map((fmt, i) => (
                          <button
                            key={fmt}
                            className="primary grow"
                            onClick={() =>
                              exportPlan(preview.current!.querySelector('svg')!, title, !!i).catch((e) =>
                                alert(message(e)),
                              )
                            }
                          >
                            {fmt}
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      {modal === 'Nuevo plano' ? (
                        <div className="grid2">
                          <Field label="Ancho (m)" type="number" min={1} value={width} set={w} />
                          <Field label="Largo (m)" type="number" min={1} value={height} set={h} />
                        </div>
                      ) : (
                        <Toggle value={clear} label="Vaciar asignaciones" set={empty} />
                      )}
                      <button disabled={busy} className="primary" onClick={version}>
                        Guardar versión
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          </Sheet>
        )
      )}
    </div>
  )
}
