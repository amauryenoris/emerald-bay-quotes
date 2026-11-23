import type ExcelJS from 'exceljs'
import { DEFAULT_RULES } from '../engine'
import { fill } from '../format'
import { faEs } from '../i18n'
import type { AnalysisResult, Applicant, ClassifiedDeposit } from '../types'
import { slotAmounts } from './slots'

export interface ExportData {
  applicationDate: string
  applicationNo: string
  cScore: string
  unit: { model: string; building: string; unitNumber: string; bedrooms: number | null; bathrooms: number | null; rent: number }
  applicants: Applicant[]
  result: AnalysisResult
}

const SHEET = 'Sheet1'
const DETAIL_SHEET = 'Detalle'
const APPLICANT_BLOCKS = [
  { name: 'A4', label: 'A', value: 'C' },
  { name: 'E4', label: 'E', value: 'G' },
  { name: 'I4', label: 'I', value: 'K' },
  { name: 'M4', label: 'M', value: 'O' },
]
const MONTH_START_ROWS = [5, 15, 25, 35, 45, 55]
const TOTAL_OFFSET = 7
const ITRR_OFFSET = 8
const SUMMARY_TOTAL_ROW = 65
const SUMMARY_ITRR_ROW = 66
const NAME_ROWS = [5, 6, 7, 8]
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const CURRENCY_FORMAT = '"$"#,##0.00'

const utcDate = (iso: string): Date => {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

const monthName = (month: string): string => `Month ${MONTH_NAMES[Number(month.split('-')[1]) - 1]}`

function setResult(cell: ExcelJS.Cell, result: number): void {
  const current = cell.value
  if (current && typeof current === 'object' && 'formula' in current && typeof current.formula === 'string') {
    cell.value = { formula: current.formula, result }
  }
}

function fillApplicantBlock(
  ws: ExcelJS.Worksheet,
  block: (typeof APPLICANT_BLOCKS)[number],
  applicant: Applicant | undefined,
  data: ExportData,
): void {
  const { result } = data
  const summary = applicant ? result.applicants.find((a) => a.applicantId === applicant.id) : undefined
  if (applicant) ws.getCell(block.name).value = applicant.name

  result.months.forEach((month, index) => {
    const start = MONTH_START_ROWS[index]
    if (applicant) ws.getCell(`${block.label}${start}`).value = monthName(month)

    if (applicant) {
      const amounts = slotAmounts(
        result.deposits
          .filter((d) => d.applicantId === applicant.id && d.month === month && d.included)
          .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
          .map((d) => d.amount),
        DEFAULT_RULES.maxDepositSlots,
      )
      for (let slot = 0; slot < DEFAULT_RULES.maxDepositSlots; slot++) {
        ws.getCell(`${block.value}${start + slot}`).value = amounts[slot] ?? null
      }
    }
    setResult(ws.getCell(`${block.value}${start + TOTAL_OFFSET}`), summary?.monthTotals[month] ?? 0)
    setResult(ws.getCell(`${block.value}${start + ITRR_OFFSET}`), summary?.monthItrr[month] ?? 0)
  })

  setResult(ws.getCell(`${block.value}${SUMMARY_TOTAL_ROW}`), summary?.sixMonthTotal ?? 0)
  setResult(ws.getCell(`${block.value}${SUMMARY_ITRR_ROW}`), summary?.sixMonthItrr ?? 0)
}

function fillMainSheet(ws: ExcelJS.Worksheet, data: ExportData): void {
  const { unit, result } = data
  ws.getCell('K1').value = utcDate(data.applicationDate)
  ws.getCell('K2').value = /^\d+$/.test(data.applicationNo) ? Number(data.applicationNo) : data.applicationNo
  ws.getCell('T5').value = data.cScore.trim() === '' ? null : Number.isNaN(Number(data.cScore)) ? data.cScore : Number(data.cScore)

  NAME_ROWS.forEach((row, i) => {
    const applicant = data.applicants[i]
    ws.getCell(`Q${row}`).value = applicant ? `${applicant.name}${applicant.isIncomeProducing ? '' : '**'}` : null
  })

  ws.getCell('R16').value = unit.model
  ws.getCell('R17').value = unit.building
  ws.getCell('R18').value = /^\d+$/.test(unit.unitNumber) ? Number(unit.unitNumber) : unit.unitNumber
  ws.getCell('S19').value = unit.rent
  ws.getCell('R20').value = unit.bedrooms
  ws.getCell('R21').value = unit.bathrooms

  const earners = data.applicants.filter((a) => a.isIncomeProducing).slice(0, APPLICANT_BLOCKS.length)
  APPLICANT_BLOCKS.forEach((block, i) => fillApplicantBlock(ws, block, earners[i], data))

  setResult(ws.getCell('E67'), result.combinedTotal)
  setResult(ws.getCell('K67'), result.combinedItrr)
  ws.getCell('D68').value = result.status
  ws.getCell('H68').value = result.reason
}

const categoryLabel = (d: ClassifiedDeposit): string => faEs[`fa.cat.${d.category}` as keyof typeof faEs]
const ruleLabel = (d: ClassifiedDeposit): string =>
  fill(faEs[`fa.rule.${d.ruleCode}` as keyof typeof faEs], { name: d.ruleParam ?? '' })

function addDetailSheet(workbook: ExcelJS.Workbook, data: ExportData): void {
  const names = new Map(data.applicants.map((a) => [a.id, a.name]))
  const ws = workbook.addWorksheet(DETAIL_SHEET, {
    views: [{ state: 'frozen', ySplit: 1 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })
  ws.columns = [
    { header: 'Aplicante', width: 22 },
    { header: 'Mes', width: 10 },
    { header: 'Fecha', width: 12 },
    { header: 'Cuenta', width: 22 },
    { header: 'Descripción', width: 60 },
    { header: 'Monto', width: 14 },
    { header: 'Tipo', width: 20 },
    { header: 'Cuenta como ingreso', width: 12 },
    { header: 'Regla aplicada', width: 40 },
    { header: 'Manual', width: 10 },
  ]
  const header = ws.getRow(1)
  header.font = { bold: true }
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8F5EE' } }

  const ordered = [...data.result.deposits].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
  for (const d of ordered) {
    const row = ws.addRow([
      names.get(d.applicantId) ?? '', d.month, utcDate(d.date), d.accountId, d.description, d.amount,
      categoryLabel(d), d.included ? 'Sí' : 'No', ruleLabel(d), d.isOverridden ? 'Sí' : '',
    ])
    row.getCell(3).numFmt = 'mm/dd/yyyy'
    row.getCell(6).numFmt = CURRENCY_FORMAT
    if (!d.included) row.font = { color: { argb: 'FF808080' } }
  }

  ws.addRow([])
  ws.addRow(['Alertas']).font = { bold: true }
  if (data.result.warnings.length === 0) ws.addRow(['Sin alertas'])
  for (const warning of data.result.warnings) ws.addRow([warning.message])
}

export function fillWorkbook(workbook: ExcelJS.Workbook, data: ExportData): void {
  const ws = workbook.getWorksheet(SHEET)
  if (!ws) throw new Error(`The template has no "${SHEET}" sheet`)
  fillMainSheet(ws, data)
  addDetailSheet(workbook, data)
  workbook.calcProperties.fullCalcOnLoad = true
}

export async function buildWorkbookBuffer(template: ArrayBuffer, data: ExportData): Promise<ArrayBuffer> {
  const { default: ExcelJSModule } = await import('exceljs')
  const workbook = new ExcelJSModule.Workbook()
  await workbook.xlsx.load(template)
  fillWorkbook(workbook, data)
  return (await workbook.xlsx.writeBuffer()) as ArrayBuffer
}
