import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import ExcelJS from 'exceljs'
import { analyze } from '../../engine'
import { buildWorkbookBuffer, type ExportData } from '../fillTemplate'
import type { AnalysisInput } from '../../types'
import fixture from '../../engine/__tests__/fixtures/chabely.json'

const TEMPLATE = path.join(process.cwd(), 'public', 'templates', 'income-verification-template.xlsx')

const input = fixture as unknown as AnalysisInput
const result = analyze(input)

const data: ExportData = {
  applicationDate: '2026-10-12',
  applicationNo: '10122026',
  cScore: '720',
  unit: { model: 'Coral', building: 'F', unitNumber: '344', bedrooms: 1, bathrooms: 1, rent: 2000 },
  applicants: input.applicants,
  result,
}

async function build(): Promise<ExcelJS.Workbook> {
  const template = readFileSync(TEMPLATE)
  const buffer = await buildWorkbookBuffer(template.buffer.slice(template.byteOffset, template.byteOffset + template.byteLength), data)
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(buffer)
  return workbook
}

const valueOf = (ws: ExcelJS.Worksheet, address: string) => {
  const v = ws.getCell(address).value
  return v && typeof v === 'object' && 'formula' in v ? v : v
}

describe.skipIf(!existsSync(TEMPLATE))('income verification export', () => {
  it('fills the header, applicant names, unit information and rent', async () => {
    const ws = (await build()).getWorksheet('Sheet1')!
    expect((ws.getCell('K1').value as Date).toISOString().slice(0, 10)).toBe('2026-10-12')
    expect(ws.getCell('K2').value).toBe(10122026)
    expect(ws.getCell('A4').value).toBe('Chabely Lazaga')
    expect(ws.getCell('Q5').value).toBe('Chabely Lazaga')
    expect(ws.getCell('Q6').value).toBe('Carlos J. Gil Perez**')
    expect(ws.getCell('Q7').value ?? null).toBeNull()
    expect(ws.getCell('T5').value).toBe(720)
    expect(ws.getCell('R16').value).toBe('Coral')
    expect(ws.getCell('R17').value).toBe('F')
    expect(ws.getCell('R18').value).toBe(344)
    expect(ws.getCell('S19').value).toBe(2000)
    expect(ws.getCell('R20').value).toBe(1)
    expect(ws.getCell('R21').value).toBe(1)
  })

  it('writes the month labels newest first and the deposits by transaction date', async () => {
    const ws = (await build()).getWorksheet('Sheet1')!
    expect(ws.getCell('A5').value).toBe('Month Sep')
    expect(ws.getCell('A15').value).toBe('Month Aug')
    expect(ws.getCell('A55').value).toBe('Month Apr')
    expect([5, 6, 7, 8, 9].map((r) => ws.getCell(`C${r}`).value ?? null)).toEqual([910.13, 1650, 1700, 1500, null])
    expect([15, 16, 17, 18].map((r) => ws.getCell(`C${r}`).value ?? null)).toEqual([690, 850, 1500, null])
  })

  it('fills the seven slots of a month that has seven deposits', async () => {
    const ws = (await build()).getWorksheet('Sheet1')!
    expect([25, 26, 27, 28, 29, 30, 31].map((r) => ws.getCell(`C${r}`).value)).toEqual([2029.5, 125, 172.5, 709.5, 100, 1500, 2178])
  })

  it('keeps the template formulas and caches their results', async () => {
    const ws = (await build()).getWorksheet('Sheet1')!
    const total = valueOf(ws, 'C12') as { formula: string; result: number }
    expect(total.formula).toBe('C5+C6+C7+C8+C9+C10+C11')
    expect(total.result).toBeCloseTo(5760.13, 2)
    expect((valueOf(ws, 'C13') as { result: number }).result).toBeCloseTo(5760.13 / 2000, 4)
    expect((valueOf(ws, 'C65') as { result: number }).result).toBeCloseTo(result.combinedTotal, 2)
    expect((valueOf(ws, 'K67') as { formula: string; result: number }).result).toBeCloseTo(result.combinedItrr, 4)
    expect((valueOf(ws, 'E67') as { formula: string }).formula).toBe('C65+G65+K65+O65')
  })

  it('writes the application status and the reason', async () => {
    const ws = (await build()).getWorksheet('Sheet1')!
    expect(ws.getCell('D68').value).toBe('Needs review')
    expect(String(ws.getCell('H68').value)).toMatch(/^Combined ITRR 2\.73 < 3\.0/)
  })

  it('keeps the logo, the merged cells and the one-page print setup', async () => {
    const ws = (await build()).getWorksheet('Sheet1')!
    expect(ws.getImages()).toHaveLength(1)
    expect(ws.model.merges.length).toBeGreaterThan(40)
    expect(ws.pageSetup).toMatchObject({ fitToPage: true, fitToWidth: 1, fitToHeight: 1, orientation: 'portrait' })
  })

  it('adds a Detalle sheet with every deposit, counted or not, and the alerts', async () => {
    const detail = (await build()).getWorksheet('Detalle')!
    expect(detail).toBeDefined()
    const rows = detail.getRows(2, result.deposits.length) ?? []
    const counted = rows.filter((row) => row.getCell(8).value === 'Sí').length
    expect(rows).toHaveLength(result.deposits.length)
    expect(counted).toBe(result.deposits.filter((d) => d.included).length)
    expect(rows.some((row) => row.getCell(8).value === 'No')).toBe(true)
    const text = detail.getSheetValues().flat().map(String).join('|')
    expect(text).toContain('Alertas')
    expect(text).toContain('El cashback no cuenta')
  })
})
