import { describe, it, expect } from 'vitest'
import { applyDecisions, groupSources, markSource, setOverride, type DecisionMap } from '../review'
import type { Applicant, ClassifiedDeposit } from '../../types'

const deposit = (over: Partial<ClassifiedDeposit>): ClassifiedDeposit => ({
  id: 'd', applicantId: 'a1', accountId: 'B-1', month: '2026-07', date: '2026-07-10',
  description: '', amount: 100, counterparty: null, category: 'zelle_p2p',
  included: false, source: null, ruleReason: '', ruleCode: 'p2p_unlisted', ruleParam: null,
  needsReview: false, isOverridden: false, ...over,
})

const applicant: Applicant = {
  id: 'a1', name: 'Ana Perez', isIncomeProducing: true, incomeType: 'W2', employer: 'Acme',
  otherIncome: ['Milagros Ravelo Perez'], linkedDescriptors: [], excludedSources: [],
}

describe('groupSources', () => {
  it('groups deposits by normalized sender with totals, counts and included counts', () => {
    const groups = groupSources([
      deposit({ id: '1', counterparty: 'Milagros Ravelo Perez', amount: 1500, included: true }),
      deposit({ id: '2', counterparty: 'MILAGROS RAVELO PEREZ', amount: 44.5, included: true }),
      deposit({ id: '3', counterparty: 'Alondra Lopez', amount: 50 }),
    ], 'a1')
    expect(groups).toHaveLength(2)
    expect(groups[0]).toMatchObject({ label: 'Milagros Ravelo Perez', total: 1544.5, count: 2, includedCount: 2 })
    expect(groups[1]).toMatchObject({ label: 'Alondra Lopez', total: 50, count: 1, includedCount: 0 })
  })

  it('keeps deposits without a sender grouped by category and not nameable', () => {
    const groups = groupSources([
      deposit({ id: '1', counterparty: null, category: 'cash_atm_deposit', amount: 690, included: true }),
      deposit({ id: '2', counterparty: null, category: 'cash_atm_deposit', amount: 850, included: true }),
    ], 'a1')
    expect(groups).toHaveLength(1)
    expect(groups[0]).toMatchObject({ label: null, category: 'cash_atm_deposit', total: 1540, count: 2 })
  })

  it('ignores other applicants and sorts by total descending', () => {
    const groups = groupSources([
      deposit({ id: '1', counterparty: 'Small', amount: 10 }),
      deposit({ id: '2', counterparty: 'Big', amount: 900 }),
      deposit({ id: '3', applicantId: 'a2', counterparty: 'Other', amount: 5000 }),
    ], 'a1')
    expect(groups.map((g) => g.label)).toEqual(['Big', 'Small'])
  })
})

describe('source decisions', () => {
  it('marks a sender as income and applies it as other income', () => {
    const map = markSource({}, 'a1', 'Alondra Lopez', 'income')
    const [result] = applyDecisions([applicant], map)
    expect(result.otherIncome).toEqual(['Milagros Ravelo Perez', 'Alondra Lopez'])
    expect(applicant.otherIncome).toEqual(['Milagros Ravelo Perez'])
  })

  it('marks a sender as not income and applies it as an excluded source', () => {
    const [result] = applyDecisions([applicant], markSource({}, 'a1', 'Behavior Profess', 'notIncome'))
    expect(result.excludedSources).toEqual(['Behavior Profess'])
  })

  it('switching a decision removes the opposite one, ignoring case and accents', () => {
    let map: DecisionMap = markSource({}, 'a1', 'José Pérez', 'income')
    map = markSource(map, 'a1', 'JOSE PEREZ', 'notIncome')
    expect(map.a1).toEqual({ income: [], notIncome: ['JOSE PEREZ'] })
  })

  it('clearing a decision removes it from both lists', () => {
    const map = markSource(markSource({}, 'a1', 'X Person', 'income'), 'a1', 'x person', 'clear')
    expect(map.a1).toEqual({ income: [], notIncome: [] })
  })

  it('does not duplicate a payer that is already listed', () => {
    const map = markSource({}, 'a1', 'milagros ravelo perez', 'income')
    const [result] = applyDecisions([applicant], map)
    expect(result.otherIncome).toEqual(['Milagros Ravelo Perez'])
  })
})

describe('setOverride', () => {
  it('stores an override only when it differs from the rule result', () => {
    expect(setOverride({}, 'd1', true, false)).toEqual({ d1: true })
    expect(setOverride({}, 'd1', true, true)).toEqual({})
  })

  it('removes an existing override when toggled back to the rule result', () => {
    expect(setOverride({ d1: true, d2: false }, 'd1', false, false)).toEqual({ d2: false })
  })

  it('does not mutate the previous overrides', () => {
    const before = { d1: true }
    setOverride(before, 'd1', false, false)
    expect(before).toEqual({ d1: true })
  })
})
