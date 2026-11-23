import { describe, it, expect } from 'vitest'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { analyze } from '../index'
import { toEngineStatements, type ExtractedStatement } from '../../api/fromExtraction'
import type { AnalysisInput, Applicant } from '../../types'

// Uses real extractions of the Chabely statements. They are sensitive and git-ignored,
// so this suite only runs on machines that have them (npm run extract in dev-server).
const EXTRACTED_DIR = path.join(process.cwd(), 'test-fixtures', 'extracted')
const hasFixtures = existsSync(EXTRACTED_DIR) && readdirSync(EXTRACTED_DIR).filter((f) => f.endsWith('.json')).length === 15

const EXPECTED_MONTHLY: Record<string, number> = {
  '2026-09': 5760.13,
  '2026-08': 3040,
  '2026-07': 6814.5,
  '2026-06': 3861,
  '2026-05': 6019,
  '2026-04': 7306,
}

function buildInput(incomeType: 'W2' | '1099'): AnalysisInput {
  const extracted = readdirSync(EXTRACTED_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => (JSON.parse(readFileSync(path.join(EXTRACTED_DIR, f), 'utf8')) as { statement: ExtractedStatement }).statement)
  const applicants: Applicant[] = [
    { id: 'a1', name: 'Chabely Lazaga', isIncomeProducing: true, incomeType, employer: 'Lazaga Behavioral Services', otherIncome: ['Milagros Ravelo Perez'], linkedDescriptors: [], excludedSources: [] },
    { id: 'a2', name: 'Carlos J. Gil Perez', isIncomeProducing: false, incomeType: 'W2', employer: '', otherIncome: [], linkedDescriptors: [], excludedSources: [] },
  ]
  return { applicationDate: '2026-10-12', rent: 2000, applicants, ...toEngineStatements(extracted, 'a1') }
}

describe.skipIf(!hasFixtures)('Chabely Lazaga with the real extracted statements (W2)', () => {
  const result = analyze(buildInput('W2'))
  const chabely = result.applicants.find((a) => a.applicantId === 'a1')!

  it.each(Object.entries(EXPECTED_MONTHLY))('matches the expected total for %s', (month, total) => {
    expect(chabely.monthTotals[month]).toBeCloseTo(total, 2)
  })

  it('leaves nothing pending review', () => {
    expect(result.reviewCount).toBe(0)
  })

  it('reconciles every statement against the bank totals', () => {
    expect(result.warnings.filter((w) => w.kind === 'totals_mismatch')).toEqual([])
  })

  it('reports the known gaps, the out-of-range statement and Needs review', () => {
    const gaps = result.warnings.filter((w) => w.kind === 'gap')
    const covers = (needle: string, from: string, to: string) =>
      gaps.some((g) => g.accountId.endsWith(needle) && (g.from ?? '') <= from && (g.to ?? '') >= to)
    expect(covers('8885', '2026-08-01', '2026-08-31')).toBe(true)
    expect(covers('2161', '2026-04-18', '2026-06-16')).toBe(true)
    expect(covers('8291', '2026-06-06', '2026-07-07')).toBe(true)
    expect(result.warnings.some((w) => w.kind === 'out_of_range')).toBe(true)
    expect(result.status).toBe('Needs review')
  })
})

describe.skipIf(!hasFixtures)('Chabely Lazaga as 1099 with the real statements', () => {
  const result = analyze(buildInput('1099'))

  const counted = result.deposits.filter((d) => d.included)
  const isFrom = (d: { counterparty: string | null }, name: string) => (d.counterparty ?? '').toUpperCase().includes(name)

  it('counts the Zelles from people who are not listed', () => {
    expect(counted.some((d) => isFrom(d, 'ALONDRA LOPEZ'))).toBe(true)
    expect(counted.some((d) => isFrom(d, 'SHEYLA'))).toBe(true)
  })

  it('still leaves out the co-applicant and the owner moving money between their own accounts', () => {
    expect(counted.some((d) => isFrom(d, 'CARLOS GIL'))).toBe(false)
    expect(counted.some((d) => d.counterparty?.toUpperCase().trim() === 'CHABELY LAZAGA')).toBe(false)
    expect(counted.some((d) => d.category === 'cashback_reward')).toBe(false)
  })

  it('only asks about the incoming wires', () => {
    const pending = result.deposits.filter((d) => d.needsReview)
    expect(pending.length).toBeGreaterThan(0)
    expect(pending.every((d) => d.category === 'wire')).toBe(true)
  })

  it('counts more income than the same statements as W2', () => {
    expect(result.combinedTotal).toBeGreaterThan(analyze(buildInput('W2')).combinedTotal)
  })
})
