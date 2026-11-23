import { describe, it, expect } from 'vitest'
import { classifyDeposit } from '../classify'
import { DEFAULT_RULES } from '../config'
import type { Applicant, Credit } from '../../types'

// Payroll processors deposit under their own name, not the employer's, and put the employee name on the line.
const base: Applicant = {
  id: 'a1', name: 'Maria Gomez', isIncomeProducing: true, incomeType: 'W2', employer: 'Sunrise Health Center',
  otherIncome: [], linkedDescriptors: [], excludedSources: [],
}
const ctxFor = (over: Partial<Applicant> = {}) => ({
  applicant: { ...base, ...over },
  coApplicantNames: ['Pedro Lopez'],
  config: DEFAULT_RULES,
})
const credit = (over: Partial<Credit>): Credit => ({
  id: 'x', statementId: 's', date: '2026-06-25', description: '', amount: 2651.49, counterparty: null, category: 'payroll', ...over,
})

describe('payroll that arrives under a processor name', () => {
  it('counts a payroll line that carries the applicant name even if the employer name does not appear', () => {
    const r = classifyDeposit(
      credit({ description: 'C1203 Allarian R Payroll Gomez Maria', counterparty: 'C1203 Allarian R' }),
      ctxFor(),
    )
    expect(r).toMatchObject({ included: true, source: 'employer', ruleCode: 'payroll_applicant', needsReview: false })
  })

  it('matches the name written with a comma and cut short by the bank', () => {
    const r = classifyDeposit(credit({ description: 'Dos of Hialeah I Payroll Gomez, Mari', amount: 322.31 }), ctxFor())
    expect(r).toMatchObject({ included: true, ruleCode: 'payroll_applicant' })
  })

  it('counts it the same way for a 1099 applicant', () => {
    const r = classifyDeposit(credit({ description: 'C1203 Allarian R Payroll Gomez Maria' }), ctxFor({ incomeType: '1099' }))
    expect(r).toMatchObject({ included: true, ruleCode: 'payroll_applicant' })
  })

  it('asks the agent when a payroll line has no employer match and no applicant name', () => {
    const r = classifyDeposit(credit({ description: 'ACME Payroll 55512' }), ctxFor())
    expect(r).toMatchObject({ included: false, needsReview: true })
  })

  it('does not count payroll that carries the co-applicant name', () => {
    const r = classifyDeposit(credit({ description: 'C1203 Allarian R Payroll Lopez Pedro' }), ctxFor())
    expect(r).toMatchObject({ included: false, ruleCode: 'co_applicant' })
  })

  it('still excludes a Zelle the applicant sends themselves, which is not payroll', () => {
    const r = classifyDeposit(credit({ category: 'zelle_p2p', description: 'Zelle payment from MARIA GOMEZ', counterparty: 'MARIA GOMEZ' }), ctxFor())
    expect(r).toMatchObject({ included: false, ruleCode: 'self_transfer' })
  })

  it('lets the agent link the processor name to the employer by hand', () => {
    const r = classifyDeposit(credit({ description: 'C1203 Allarian R Payroll 5512' }), ctxFor({ linkedDescriptors: ['Allarian'] }))
    expect(r).toMatchObject({ included: true, source: 'employer', ruleCode: 'employer' })
  })

  it('labels a refund that carries the applicant name as a refund, not as a self transfer', () => {
    const r = classifyDeposit(credit({ category: 'refund_reversal', amount: 3, description: 'Bank Credit Fee Refund Maria Gomez' }), ctxFor())
    expect(r).toMatchObject({ included: false, ruleCode: 'refund' })
  })
})
