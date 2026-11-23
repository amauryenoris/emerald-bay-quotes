import { describe, it, expect } from 'vitest'
import { analyze } from '../index'
import type { AnalysisInput, Applicant } from '../../types'

const applicant = (over: Partial<Applicant>): Applicant => ({
  id: 'a1',
  name: 'Ana Perez',
  isIncomeProducing: true,
  incomeType: 'W2',
  employer: 'Acme',
  otherIncome: [],
  linkedDescriptors: [],
  excludedSources: [],
  ...over,
})

const base = (applicants: Applicant[]): AnalysisInput => ({
  applicationDate: '2026-10-12',
  rent: 2000,
  applicants,
  statements: [],
  credits: [],
})

describe('analysis never blocks, it alerts', () => {
  it('still returns a result when an income applicant uploaded no statements', () => {
    const result = analyze(base([applicant({})]))
    expect(result.combinedTotal).toBe(0)
    expect(result.warnings).toHaveLength(1)
    expect(result.warnings[0]).toMatchObject({ kind: 'no_statements', applicantId: 'a1' })
    expect(result.status).toBe('Needs review')
  })

  it('does not alert for non income producing applicants', () => {
    const result = analyze(base([applicant({ isIncomeProducing: false })]))
    expect(result.warnings).toEqual([])
  })

  it('alerts only for the applicant that is missing statements', () => {
    const input = base([applicant({}), applicant({ id: 'a2', name: 'Luis Gomez' })])
    input.statements = [{
      id: 's', applicantId: 'a1', accountId: 'X-1', bank: 'B', last4: '1',
      periodStart: '2026-04-01', periodEnd: '2026-09-30', totalDepositsReported: null,
    }]
    const result = analyze(input)
    expect(result.warnings.map((w) => [w.kind, w.applicantId])).toEqual([['no_statements', 'a2']])
  })
})
