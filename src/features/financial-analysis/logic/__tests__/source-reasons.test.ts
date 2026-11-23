import { describe, it, expect } from 'vitest'
import { groupSources } from '../review'
import type { ClassifiedDeposit } from '../../types'

const deposit = (over: Partial<ClassifiedDeposit>): ClassifiedDeposit => ({
  id: 'd', applicantId: 'a1', accountId: 'B-1', month: '2026-09', date: '2026-09-14', description: '', amount: 100,
  counterparty: 'WEALTHFRONT BROKERAGE LLC', category: 'internal_transfer', included: false, source: null,
  ruleReason: '', ruleCode: 'internal_transfer', ruleParam: null, needsReview: false, isOverridden: false, ...over,
})

describe('groupSources explains why a sender counts or not', () => {
  it('lists the rules applied to the sender, the most frequent first, with how many deposits each', () => {
    const [group] = groupSources([
      deposit({ id: '1' }),
      deposit({ id: '2' }),
      deposit({ id: '3', included: true, ruleCode: 'other_income', ruleParam: 'WEALTHFRONT BROKERAGE LLC' }),
    ], 'a1')
    expect(group.reasons).toEqual([
      { code: 'internal_transfer', param: null, count: 2 },
      { code: 'other_income', param: 'WEALTHFRONT BROKERAGE LLC', count: 1 },
    ])
  })

  it('has a single reason when every deposit of the sender follows the same rule', () => {
    const [group] = groupSources([deposit({ id: '1' }), deposit({ id: '2' })], 'a1')
    expect(group.reasons).toEqual([{ code: 'internal_transfer', param: null, count: 2 }])
  })

  it('also explains deposits without a sender', () => {
    const [group] = groupSources([deposit({ counterparty: null, category: 'cash_atm_deposit', ruleCode: 'bank_deposit', included: true })], 'a1')
    expect(group.reasons).toEqual([{ code: 'bank_deposit', param: null, count: 1 }])
  })

  it('reports a manual override as the reason', () => {
    const [group] = groupSources([deposit({ included: true, isOverridden: true, ruleCode: 'manual_include' })], 'a1')
    expect(group.reasons[0]).toMatchObject({ code: 'manual_include' })
  })
})
