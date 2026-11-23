import { describe, it, expect } from 'vitest'
import { analyze } from '../index'
import type { AnalysisInput, Applicant, Statement } from '../../types'

const applicant = (name: string): Applicant => ({
  id: 'a1', name, isIncomeProducing: true, incomeType: 'W2', employer: 'Acme', otherIncome: [], linkedDescriptors: [], excludedSources: [],
})
const statement = (id: string, accountHolder?: string): Statement => ({
  id, applicantId: 'a1', accountId: `B-${id}`, bank: 'B', last4: id, periodStart: '2026-04-01', periodEnd: '2026-09-30',
  totalDepositsReported: null, accountHolder,
})
const run = (name: string, statements: Statement[]) =>
  analyze({ applicationDate: '2026-10-12', rent: 2000, applicants: [applicant(name)], statements, credits: [] } as AnalysisInput)
const mismatches = (name: string, statements: Statement[]) => run(name, statements).warnings.filter((w) => w.kind === 'name_mismatch')

describe('applicant name versus the account holder on the statements', () => {
  it('warns when the typed name does not match the holder, naming the holder', () => {
    const [warning] = mismatches('Osmany Figueroa', [statement('1', 'OSMAY FIGUEROA')])
    expect(warning).toMatchObject({ kind: 'name_mismatch', applicantId: 'a1', detail: 'OSMAY FIGUEROA' })
  })

  it('does not warn when the name matches', () => {
    expect(mismatches('Osmay Figueroa', [statement('1', 'OSMAY FIGUEROA')])).toEqual([])
  })

  it('accepts a shorter typed name and a joint account', () => {
    expect(mismatches('Mariam Cea', [statement('1', 'MARIAM DAISY CEA MARTIN, KATHERINE RODRIGUEZ CEA')])).toEqual([])
  })

  it('does not warn when the statements carry no holder', () => {
    expect(mismatches('Anyone Else', [statement('1')])).toEqual([])
  })

  it('does not warn when at least one account is in the applicant name', () => {
    expect(mismatches('Chabely Lazaga', [statement('1', 'LAZAGA BEHAVIORAL SERVICES INC'), statement('2', 'CHABELY LAZAGA RAVELO')])).toEqual([])
  })

  it('warns once, not once per statement', () => {
    expect(mismatches('Osmany Figueroa', [statement('1', 'OSMAY FIGUEROA'), statement('2', 'OSMAY FIGUEROA')])).toHaveLength(1)
  })

  it('never blocks the analysis or changes the status by itself', () => {
    const result = run('Osmany Figueroa', [statement('1', 'OSMAY FIGUEROA')])
    expect(result.status).toBe('Denied')
  })
})
