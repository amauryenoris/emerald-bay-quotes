import { describe, it, expect } from 'vitest'
import { classifyDeposit } from '../classify'
import { analyze } from '../index'
import { DEFAULT_RULES } from '../config'
import type { AnalysisInput, Applicant, Credit } from '../../types'

const base: Applicant = {
  id: 'a1', name: 'Mariam Cea', isIncomeProducing: true, incomeType: 'W2', employer: 'Susana Wesley Health Center',
  otherIncome: [], linkedDescriptors: [], excludedSources: [],
}
const RENT = 2650
const ctxFor = (type: 'W2' | '1099', rent: number | null = RENT) => ({
  applicant: { ...base, incomeType: type }, coApplicantNames: ['Osmay Figueroa'], config: DEFAULT_RULES, rent: rent ?? undefined,
})
const credit = (over: Partial<Credit>): Credit => ({
  id: 'x', statementId: 's', date: '2026-06-08', description: '', amount: 19000, counterparty: null, category: 'cash_atm_deposit', ...over,
})

describe('large deposits at the bank for a W2 are left for the agent to decide', () => {
  it('does not count a deposit of 2x the rent or more and asks the agent', () => {
    expect(classifyDeposit(credit({ amount: 19000 }), ctxFor('W2'))).toMatchObject({
      included: false, needsReview: true, ruleCode: 'large_deposit_review',
    })
  })

  it('treats the threshold as inclusive and applies to ATM, mobile and branch deposits', () => {
    for (const category of ['cash_atm_deposit', 'mobile_check_deposit', 'branch_deposit'] as const) {
      expect(classifyDeposit(credit({ category, amount: RENT * 2 }), ctxFor('W2'))).toMatchObject({ needsReview: true })
    }
  })

  it('counts a deposit below the threshold, like one roughly equal to a month of rent', () => {
    expect(classifyDeposit(credit({ amount: 2600 }), ctxFor('W2'))).toMatchObject({ included: true, source: 'bank_deposit' })
    expect(classifyDeposit(credit({ amount: RENT * 2 - 0.01 }), ctxFor('W2'))).toMatchObject({ included: true })
  })

  it('still counts large deposits for a 1099', () => {
    expect(classifyDeposit(credit({ amount: 19000 }), ctxFor('1099'))).toMatchObject({ included: true, source: 'bank_deposit' })
  })

  it('does not apply to payroll', () => {
    const payroll = credit({ category: 'payroll', amount: 9000, description: 'ACME PAYROLL INDN:MARIAM CEA' })
    expect(classifyDeposit(payroll, ctxFor('W2'))).toMatchObject({ included: true, ruleCode: 'payroll_applicant' })
  })

  it('is off when the rent is unknown or the multiple is zero', () => {
    expect(classifyDeposit(credit({}), ctxFor('W2', null))).toMatchObject({ included: true })
    expect(classifyDeposit(credit({}), { ...ctxFor('W2'), config: { ...DEFAULT_RULES, largeDepositRentMultiple: 0 } })).toMatchObject({ included: true })
  })
})

describe('large deposits in the analysis', () => {
  const input = (payrollPerMonth: number): AnalysisInput => ({
    applicationDate: '2026-10-12',
    rent: RENT,
    applicants: [base],
    statements: [{ id: 's', applicantId: 'a1', accountId: 'X-1', bank: 'B', last4: '1', periodStart: '2026-04-01', periodEnd: '2026-09-30', totalDepositsReported: null }],
    credits: [
      ...['04', '05', '06', '07', '08', '09'].map((m): Credit => ({
        id: `p${m}`, statementId: 's', date: `2026-${m}-15`, description: 'SUSANA WESLEY HEALTH CENTER PAYROLL', amount: payrollPerMonth, counterparty: 'Susana Wesley Health Center', category: 'payroll',
      })),
      credit({ id: 'big', statementId: 's', date: '2026-06-08' }),
    ],
  })

  it('is left out of the total, flagged, and the agent can include it', () => {
    const r = analyze(input(2000))
    expect(r.reviewCount).toBe(1)
    expect(r.combinedTotal).toBe(12000)
    const included = analyze({ ...input(2000), overrides: { big: true } })
    expect(included.combinedTotal).toBe(31000)
    expect(included.reviewCount).toBe(0)
  })

  it('does not stop an approval when income already reaches 3x without it', () => {
    expect(analyze(input(8000)).status).toBe('Approved')
  })

  it('needs review while income is below 3x and the large deposit is undecided', () => {
    expect(analyze(input(2000)).status).toBe('Needs review')
  })
})
