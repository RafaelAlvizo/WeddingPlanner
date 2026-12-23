import { download, saveBlob } from './client'
import {
  live,
  dateText,
  money,
  entries,
  isMove,
  statement,
  today,
  types,
  seats,
  getPlan,
  type Asset,
  type Space,
} from './domain'
export async function makeExport(s: Space, index: number, pid?: string) {
  const rows = live(s).filter((i) => !pid || i.project === pid),
    cut = new Date().toISOString(),
    name = 'Rafa-Deyi-' + today()
  const expenses = rows.filter((i) => i.kind === 'expense'),
    guests = rows.filter((i) => i.kind === 'guest')
  const get = (id?: string) => rows.find((i) => i.id === id)?.title || ''
  if (index < 2) {
    const { default: xlsx } = await import('write-excel-file/browser')
    const costs = expenses
      .filter((i) => !i.draft)
      .map((i) => {
        const a = statement(rows, i)
        return [
          get(i.project),
          i.title,
          i.category || 'Sin categoría',
          get(i.vendor),
          i.amount == null ? null : i.amount / 100,
          a.paid / 100,
          a.remaining == null ? null : a.remaining / 100,
          a.status,
        ]
      })
    const guestRows = guests.map((i) => {
      const p = rows.find((v) => v.id === i.project)!,
        seat = seats(getPlan(rows, p)).find((v) => v.guest === i.id)
      return [
        get(i.project),
        i.title,
        p.guestLists?.find((l) => l.id === i.guestList)?.title || 'Sin lista',
        i.group,
        i.status,
        i.minor ? 'Menor' : 'Adulto',
        i.person,
        i.diet,
        i.excluded ? 'No' : 'Sí',
        seat?.table.name,
        seat ? seat.index + 1 : null,
        i.notes,
      ]
    })
    const movementRows = rows
      .filter((i) => isMove(i) && !i.draft)
      .flatMap((i) =>
        (i.prior ? i.parts : entries(i))!.map((p) => [
          i.id,
          get(i.project),
          i.date,
          types[i.kind],
          i.title,
          i.person,
          i.by,
          p.fund,
          p.location,
          i.prior ? 0 : p.amount / 100,
          i.prior ? 'Incluido en apertura' : '',
        ]),
      )
    const sheets =
      index === 1
        ? [
            {
              sheet: 'Invitados',
              data: [
                [
                  'Proyecto',
                  'Nombre',
                  'Lista',
                  'Grupo',
                  'Asistencia',
                  'Tipo',
                  'De parte de',
                  'Restricciones',
                  'Facturable',
                  'Mesa',
                  'Silla',
                  'Notas',
                ],
                ...guestRows,
              ],
            },
          ]
        : [
            {
              sheet: 'Gastos',
              data: [
                [
                  'Proyecto',
                  'Concepto',
                  'Categoría',
                  'Proveedor',
                  'Total MXN',
                  'Pagado',
                  'Pendiente',
                  'Estado',
                ],
                ...costs,
              ],
            },
            {
              sheet: 'Movimientos',
              data: [
                [
                  'ID',
                  'Proyecto',
                  'Fecha',
                  'Tipo',
                  'Concepto',
                  'Responsable',
                  'Captura',
                  'Fondo',
                  'Ubicación',
                  'MXN',
                  'Notas',
                ],
                ...movementRows,
              ],
            },
            {
              sheet: 'Borradores',
              data: [
                ['Proyecto', 'Tipo', 'Concepto'],
                ...rows.filter((i) => i.draft).map((i) => [get(i.project), types[i.kind], i.title]),
              ],
            },
          ]
    await xlsx(
      sheets.map((sh) => ({
        ...sh,
        data: [...sh.data, [], ['Fecha de corte', cut]],
        columns: sh.data[0].map(() => ({ width: 23 })),
      })),
    ).toFile(name + (index ? '-invitados' : '-finanzas') + '.xlsx')
    return
  }
  const { default: Zip } = await import('jszip'),
    zip = new Zip()
  const selected =
    index === 2
      ? rows.filter((i) => i.kind === 'expense' || isMove(i))
      : index === 5
        ? s.items.filter((i) => !pid || i.project === pid)
        : rows
  const files = new Map<string, Asset>()
  const relations = selected.map((i) => ({
    id: i.id,
    project: i.project,
    kind: i.kind,
    parent: i.parent,
    related: i.related,
    expense: i.expense,
    files: (i.files || []).map((f) => {
      files.set(f.id, f)
      return f.id
    }),
  }))
  const paths: Record<string, string> = {}
  for (const [id, file] of files) {
    const filePath = 'originales/' + id + '-' + file.name.replace(/[^\p{L}\d._ -]/gu, '_')
    zip.file(filePath, await download(file))
    paths[id] = filePath
  }
  if (index === 5) {
    const data = {
      schema: 1,
      cut,
      project: pid,
      items: selected.map((i) => ({ ...i, files: i.files?.map(({ thumb, ...file }) => file) })),
      history: s.history.filter((h) => (pid ? h.project === pid : true)),
      access: s.access.filter((a) => !pid || a.project === pid).map(({ uid, ...permission }) => permission),
    }
    zip.file('respaldo.json', JSON.stringify(data, null, 2))
  }
  if (index === 2) {
    const { jsPDF } = await import('jspdf'),
      doc = new jsPDF()
    let y = 20
    function line(text: string, size = 11) {
      doc.setFontSize(size)
      for (const segment of doc.splitTextToSize(text, 175)) {
        if (y > 276) {
          doc.addPage()
          y = 20
        }
        doc.text(segment, 16, y)
        y += size * 0.55
      }
    }
    line('Rafa & Deyi', 24)
    line('Gastos y comprobantes · ' + cut)
    for (const draft of [false, true]) {
      line(draft ? 'Borradores' : 'Gastos', 16)
      for (const x of expenses.filter((i) => !!i.draft === draft)) {
        const st = statement(rows, x)
        y += 6
        line(x.title + ' · ' + get(x.project), 14)
        line(
          'Total ' +
            money(x.amount) +
            '     Pagado ' +
            money(st.paid) +
            '     Pendiente ' +
            money(st.remaining),
        )
        for (const i of [x, ...st.moves]) {
          if (i !== x) line(types[i.kind] + ' · ' + dateText(i.date) + ' · ' + money(i.amount))
          for (const f of i.files || []) {
            line('Anexo · ' + f.name)
            if (['image/jpeg', 'image/png'].includes(f.type)) {
              try {
                const buffer = new Uint8Array(await zip.file(paths[f.id])!.async('arraybuffer')),
                  dims = doc.getImageProperties(buffer),
                  size = Math.min(90 / dims.width, 80 / dims.height)
                if (y + size * dims.height > 275) {
                  doc.addPage()
                  y = 20
                }
                doc.addImage(buffer, dims.fileType, 16, y, dims.width * size, dims.height * size)
                y += dims.height * size + 4
              } catch {
                /* Siempre se incluye el original. */
              }
            }
          }
        }
      }
    }
    zip.file('gastos.pdf', doc.output('arraybuffer'))
  }
  zip.file('manifiesto.json', JSON.stringify({ schema: 1, cut, paths, relations }, null, 2))
  saveBlob(
    await zip.generateAsync({ type: 'blob' }),
    name + ['', '', '-gastos', '-archivos', '', '-respaldo'][index] + '.zip',
  )
}
