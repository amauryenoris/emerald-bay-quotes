import { describe, it, expect } from 'vitest'
import { analyze } from '../index'
import type { AnalysisInput, Credit, Statement } from '../../types'

const MONTHS = ['04', '05', '06', '07', '08', '09']

const statement = (over: Partial<Statement>): Statement => ({
  id: 's', applicantId: 'a1', accountId: 'X-1', bank: 'B', last4: '1',
  periodStart: '2026-04-01', periodEnd: '2026-09-30', totalDepositsReported: null, ...over,
})

const payroll = (month: string, amount: number, statementId = 's'): Credit => ({
  id: `c${month}`, statementId, date: `2026-${month}-15`, description: 'ACME PAYROLL', amount, counterparty: 'Acme', category: 'payroll',
})

const input = (statements: Statement[], credits: Credit[]): AnalysisInput => ({
  applicationDate: '2026-10-12',
  rent: 2000,
  applicants: [{ id: 'a1', name: 'Ana Perez', isIncomeProducing: true, incomeType: 'W2', employer: 'Acme', otherIncome: [], linkedDescriptors: [], excludedSources: [] }],
  statements,
  credits,
})

const fullYear = (amount: number) => MONTHS.map((m) => payroll(m, amount))

describe('missing statements only matter when income is below 3x', () => {
  it('approves when income reaches 3x even though a month is missing, and still lists the gap', () => {
    const credits = MONTHS.slice(0, 5).map((m) => payroll(m, 7200))
    const result = analyze(input([statement({ periodEnd: '2026-08-31', totalDepositsReported: 36000 })], credits))
    expect(result.status).toBe('Approved')
    expect(result.reason).toBe('Combined ITRR 3.00 ≥ 3.0')
    expect(result.warnings.some((w) => w.kind === 'gap')).toBe(true)
  })

  it('needs review, showing the ratio, when income is below 3x and a month is missing', () => {
    const credits = MONTHS.slice(0, 5).map((m) => payroll(m, 5000))
    const result = analyze(input([statement({ periodEnd: '2026-08-31', totalDepositsReported: 25000 })], credits))
    expect(result.status).toBe('Needs review')
    expect(result.reason).toMatch(/Combined ITRR 2\.08 < 3\.0/)
    expect(result.reason).toMatch(/coverage gaps: 1/)
  })

  it('denies when income is below 3x and nothing is missing', () => {
    const result = analyze(input([statement({ totalDepositsReported: 30000 })], fullYear(5000)))
    expect(result.status).toBe('Denied')
  })

  it('an ignored out-of-range statement never forces a review by itself', () => {
    const old = statement({ id: 'old', accountId: 'X-2', periodStart: '2026-01-01', periodEnd: '2026-02-01' })
    const result = analyze(input([statement({ totalDepositsReported: 30000 }), old], fullYear(5000)))
    expect(result.warnings.some((w) => w.kind === 'out_of_range')).toBe(true)
    expect(result.status).toBe('Denied')
  })

  it('approves at 3x even with a deposit pending review, since it could only add income', () => {
    const credits = [...fullYear(6000), { ...payroll('09', 500), id: 'extra', description: 'UNKNOWN CO', counterparty: 'Unknown Co', category: 'ach_credit' as const }]
    const result = analyze(input([statement({ totalDepositsReported: 36500 })], credits))
    expect(result.reviewCount).toBe(1)
    expect(result.status).toBe('Approved')
  })

  it('statement totals that do not reconcile always need review, even above 3x', () => {
    const result = analyze(input([statement({ totalDepositsReported: 1 })], fullYear(7000)))
    expect(result.status).toBe('Needs review')
    expect(result.reason).toMatch(/do not match/)
  })

  it('an applicant whose only statements are out of range is alerted as having none', () => {
    const old = statement({ id: 'old', periodStart: '2026-01-01', periodEnd: '2026-02-01' })
    const result = analyze(input([old], []))
    expect(result.warnings.map((w) => w.kind).sort()).toEqual(['no_statements', 'out_of_range'])
    expect(result.status).toBe('Needs review')
  })
})
