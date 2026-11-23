import { describe, it, expect } from 'vitest'
import { analyze } from '../index'
import type { AnalysisInput } from '../../types'
import fixture from './fixtures/chabely.json'

// Synthetic fixture rebuilt from the expected-results table; replace with real extractions when available.
const input = fixture as unknown as AnalysisInput

const EXPECTED_MONTHLY: Record<string, number> = {
  '2026-09': 5760.13,
  '2026-08': 3040,
  '2026-07': 6814.5,
  '2026-06': 3861,
  '2026-05': 6019,
  '2026-04': 7306,
}

describe('Chabely Lazaga case', () => {
  const result = analyze(input)
  const chabely = result.applicants.find((a) => a.applicantId === 'a1')!

  it('uses the six full months before the application date', () => {
    expect(result.months).toEqual(Object.keys(EXPECTED_MONTHLY))
  })

  it.each(Object.entries(EXPECTED_MONTHLY))('totals %s by transaction date', (month, total) => {
    expect(chabely.monthTotals[month]).toBeCloseTo(total, 2)
  })

  it('computes six-month and combined totals from the monthly sums', () => {
    const sum = Object.values(EXPECTED_MONTHLY).reduce((a, b) => a + b, 0)
    expect(chabely.sixMonthTotal).toBeCloseTo(sum, 2)
    expect(result.combinedTotal).toBeCloseTo(sum, 2)
    expect(result.combinedItrr).toBeCloseTo(sum / 12000, 4)
  })

  it('gives the non-income applicant zero income', () => {
    expect(result.applicants.find((a) => a.applicantId === 'a2')!.sixMonthTotal).toBe(0)
  })

  it('excludes internal, co-applicant, unlisted, cashback and wire deposits', () => {
    const excluded = result.deposits.filter((d) => !d.included)
    expect(excluded.map((d) => d.amount).sort((a, b) => a - b)).toEqual(
      [60, 90, 150, 200, 300, 500, 509.85, 800, 4000],
    )
    expect(excluded.every((d) => !d.needsReview)).toBe(true)
  })

  it('drops the credit from the out-of-range statement', () => {
    expect(result.deposits.find((d) => d.date === '2026-01-20')).toBeUndefined()
  })

  it('reports the known coverage gaps and the out-of-range statement', () => {
    const gaps = result.warnings.filter((w) => w.kind === 'gap')
    const has = (acc: string, from: string, to: string) =>
      gaps.some((g) => g.accountId === acc && (g.from ?? '') <= from && (g.to ?? '') >= to)
    expect(has('BOFA-8885', '2026-08-01', '2026-08-31')).toBe(true)
    expect(has('BOFA-2161', '2026-04-18', '2026-06-16')).toBe(true)
    expect(has('WF-8291', '2026-06-06', '2026-07-07')).toBe(true)
    expect(result.warnings.some((w) => w.kind === 'out_of_range' && w.statementId === 'w-0')).toBe(true)
  })

  it('reconciles every statement total', () => {
    expect(result.warnings.filter((w) => w.kind === 'totals_mismatch')).toEqual([])
  })

  it('returns Needs review because of coverage gaps, even if the ratio would deny', () => {
    expect(result.status).toBe('Needs review')
    expect(result.reason).toMatch(/gap|coverage/i)
  })

  it('lets a manual override change the totals', () => {
    const wire = result.deposits.find((d) => d.amount === 4000)!
    const overridden = analyze({ ...input, overrides: { [wire.id]: true } })
    expect(overridden.combinedTotal).toBeCloseTo(result.combinedTotal + 4000, 2)
    expect(overridden.deposits.find((d) => d.id === wire.id)).toMatchObject({ included: true, isOverridden: true })
  })

  it('does not mutate its input', () => {
    const snapshot = JSON.stringify(input)
    analyze(input)
    expect(JSON.stringify(input)).toBe(snapshot)
  })
})

describe('approval criteria', () => {
  const clean = (rent: number, amountPerMonth: number): AnalysisInput => ({
    applicationDate: '2026-10-12',
    rent,
    applicants: [{ id: 'a1', name: 'Ana Perez', isIncomeProducing: true, incomeType: 'W2', employer: 'Acme', otherIncome: [], linkedDescriptors: [], excludedSources: [] }],
    statements: [{ id: 's', applicantId: 'a1', accountId: 'X-1', bank: 'B', last4: '1', periodStart: '2026-04-01', periodEnd: '2026-09-30', totalDepositsReported: amountPerMonth * 6 }],
    credits: ['04', '05', '06', '07', '08', '09'].map((m) => ({
      id: `c${m}`, statementId: 's', date: `2026-${m}-15`, description: 'ACME PAYROLL', amount: amountPerMonth, counterparty: 'Acme', category: 'payroll' as const,
    })),
  })

  it('approves at exactly 3.0', () => {
    const r = analyze(clean(2000, 6000))
    expect(r.status).toBe('Approved')
    expect(r.reason).toBe('Combined ITRR 3.00 ≥ 3.0')
  })

  it('denies below 3.0', () => {
    const r = analyze(clean(2000, 5000))
    expect(r.status).toBe('Denied')
    expect(r.reason).toBe('Combined ITRR 2.50 < 3.0')
  })

  it('needs review when deposits are pending review', () => {
    const input = clean(2000, 6000)
    input.credits[0] = { ...input.credits[0], category: 'ach_credit', description: 'UNKNOWN', counterparty: 'Unknown' }
    const r = analyze(input)
    expect(r.status).toBe('Needs review')
    expect(r.reviewCount).toBe(1)
  })

  it('a manual override resolves a pending review', () => {
    const input = clean(2000, 6000)
    input.credits[0] = { ...input.credits[0], category: 'ach_credit', description: 'UNKNOWN', counterparty: 'Unknown' }
    const r = analyze({ ...input, overrides: { c04: true } })
    expect(r.status).toBe('Approved')
  })

  it('reconciles credits dated outside every statement as a mismatch only through totals', () => {
    const input = clean(2000, 6000)
    input.statements[0] = { ...input.statements[0], totalDepositsReported: 1 }
    expect(analyze(input).status).toBe('Needs review')
  })
})
