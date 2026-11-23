import { describe, it, expect } from 'vitest'
import { classifyDeposit } from '../classify'
import { analyze } from '../index'
import { DEFAULT_RULES } from '../config'
import { applyDecisions, markSource } from '../../logic/review'
import type { AnalysisInput, Applicant, Credit } from '../../types'

const base: Applicant = {
  id: 'a1', name: 'Isaac Leon', isIncomeProducing: true, incomeType: 'W2', employer: 'Acme',
  otherIncome: [], linkedDescriptors: [], excludedSources: [],
}
const ctx = (over: Partial<Applicant> = {}) => ({
  applicant: { ...base, ...over }, coApplicantNames: ['Maria Gomez'], config: DEFAULT_RULES,
})
const credit = (over: Partial<Credit>): Credit => ({
  id: 'x', statementId: 's', date: '2026-09-14', description: 'Transfer WEALTHFRONT BROKERAGE LLC', amount: 6357.11,
  counterparty: 'WEALTHFRONT BROKERAGE LLC', category: 'internal_transfer', ...over,
})

describe('what the agent marks as income beats the automatic rules', () => {
  it('without a decision a transfer read as internal stays out', () => {
    expect(classifyDeposit(credit({}), ctx())).toMatchObject({ included: false, ruleCode: 'internal_transfer' })
  })

  it('counts a sender marked as income even when the reader labelled it an internal transfer', () => {
    const r = classifyDeposit(credit({}), ctx({ otherIncome: ['WEALTHFRONT BROKERAGE LLC'] }))
    expect(r).toMatchObject({ included: true, source: 'other_income:WEALTHFRONT BROKERAGE LLC', ruleCode: 'other_income' })
  })

  it('matches the marked sender ignoring the company suffix', () => {
    const r = classifyDeposit(credit({ counterparty: 'Wealthfront Brokerage' }), ctx({ otherIncome: ['WEALTHFRONT BROKERAGE LLC'] }))
    expect(r).toMatchObject({ included: true })
  })

  it('counts a marked sender that the rules took for a co-applicant', () => {
    const zelle = credit({ category: 'zelle_p2p', counterparty: 'Maria Gomez', description: 'Zelle from Maria Gomez' })
    expect(classifyDeposit(zelle, ctx())).toMatchObject({ included: false, ruleCode: 'co_applicant' })
    expect(classifyDeposit(zelle, ctx({ otherIncome: ['Maria Gomez'] }))).toMatchObject({ included: true })
  })

  it('"not income" still wins over "income"', () => {
    const r = classifyDeposit(credit({}), ctx({ otherIncome: ['WEALTHFRONT BROKERAGE LLC'], excludedSources: ['WEALTHFRONT BROKERAGE LLC'] }))
    expect(r).toMatchObject({ included: false, ruleCode: 'source_excluded' })
  })
})

describe('marking the sender in the review screen changes the total', () => {
  const input = (): AnalysisInput => ({
    applicationDate: '2026-10-12',
    rent: 2000,
    applicants: [base],
    statements: [{ id: 's', applicantId: 'a1', accountId: 'X-1', bank: 'B', last4: '1', periodStart: '2026-04-01', periodEnd: '2026-09-30', totalDepositsReported: null }],
    credits: [
      credit({ id: 'c1', date: '2026-09-14', amount: 6357.11 }),
      credit({ id: 'c2', date: '2026-09-28', amount: 600 }),
      credit({ id: 'c3', date: '2026-08-20', amount: 450, category: 'other' }),
    ],
  })

  it('adds every deposit of that sender, whatever category it was read as', () => {
    const before = analyze(input())
    expect(before.combinedTotal).toBe(0)
    const decisions = markSource({}, 'a1', 'WEALTHFRONT BROKERAGE LLC', 'income')
    const after = analyze({ ...input(), applicants: applyDecisions([base], decisions) })
    expect(after.combinedTotal).toBeCloseTo(7407.11, 2)
    expect(after.deposits.every((d) => d.included && d.ruleCode === 'other_income')).toBe(true)
  })
})
