import { describe, it, expect } from 'vitest'
import { classifyDeposit } from '../classify'
import { DEFAULT_RULES } from '../config'
import type { Applicant, Credit } from '../../types'

const base: Applicant = {
  id: 'a1', name: 'Chabely Lazaga', isIncomeProducing: true, incomeType: '1099', employer: 'Lazaga Behavioral Services',
  otherIncome: [], linkedDescriptors: [], excludedSources: [],
}
const ctxFor = (incomeType: 'W2' | '1099') => ({
  applicant: { ...base, incomeType },
  coApplicantNames: ['Carlos Gil Perez'],
  config: DEFAULT_RULES,
})
const credit = (over: Partial<Credit>): Credit => ({
  id: 'x', statementId: 's', date: '2026-07-10', description: '', amount: 100, counterparty: null, category: 'other', ...over,
})

describe('1099 company owner: almost everything that comes in counts', () => {
  const ctx = ctxFor('1099')

  it.each([
    ['a Zelle from a person who is not listed', credit({ category: 'zelle_p2p', counterparty: 'Alondra Lopez' })],
    ['an ACH from a customer', credit({ category: 'ach_credit', counterparty: 'Acme Customer' })],
    ['an unclassified credit', credit({ category: 'other', counterparty: 'Some Client' })],
  ])('counts %s', (_label, c) => {
    expect(classifyDeposit(c, ctx)).toMatchObject({ included: true, needsReview: false })
  })

  it('does not count what the co-applicant sends', () => {
    const r = classifyDeposit(credit({ category: 'zelle_p2p', counterparty: 'Carlos Gil Perez' }), ctx)
    expect(r).toMatchObject({ included: false, needsReview: false, ruleCode: 'co_applicant' })
  })

  it('does not count money the owner moves between their own accounts', () => {
    expect(classifyDeposit(credit({ category: 'zelle_p2p', counterparty: 'CHABELY LAZAGA' }), ctx)).toMatchObject({ included: false })
    expect(classifyDeposit(credit({ category: 'internal_transfer' }), ctx)).toMatchObject({ included: false })
  })

  it('still leaves out cashback, interest and refunds', () => {
    for (const category of ['cashback_reward', 'interest', 'refund_reversal'] as const) {
      expect(classifyDeposit(credit({ category }), ctx).included).toBe(false)
    }
  })

  it('asks the agent about incoming wires instead of counting them silently', () => {
    expect(classifyDeposit(credit({ category: 'wire', counterparty: 'Banco Bilbao Viz' }), ctx)).toMatchObject({
      included: false, needsReview: true, ruleCode: 'wire_1099_review',
    })
  })

  it('honours the wire policy from config', () => {
    const wire = credit({ category: 'wire' })
    expect(classifyDeposit(wire, { ...ctx, config: { ...DEFAULT_RULES, wireIn1099: 'include' } })).toMatchObject({ included: true })
    expect(classifyDeposit(wire, { ...ctx, config: { ...DEFAULT_RULES, wireIn1099: 'exclude' } })).toMatchObject({ included: false, needsReview: false })
  })
})

describe('deposits made at the bank count for W2 and 1099', () => {
  it.each(['W2', '1099'] as const)('%s: ATM, mobile and branch deposits count', (type) => {
    for (const category of ['cash_atm_deposit', 'mobile_check_deposit', 'branch_deposit'] as const) {
      expect(classifyDeposit(credit({ category }), ctxFor(type))).toMatchObject({ included: true, source: 'bank_deposit' })
    }
  })

  it.each(['W2', '1099'] as const)('%s: a bank deposit still counts when the reader left it as other or ACH', (type) => {
    for (const [category, description] of [
      ['other', 'ATM CASH DEPOSIT 09/15 6707 NW 186TH ST'],
      ['other', 'Mobile Check Deposit'],
      ['ach_credit', 'REMOTE DEPOSIT CAPTURE'],
      ['other', 'Counter Credit'],
      ['other', 'BKOFAMERICA MOBILE 09/07 DEPOSIT'],
    ] as const) {
      expect(classifyDeposit(credit({ category, description }), ctxFor(type))).toMatchObject({ included: true, source: 'bank_deposit' })
    }
  })

  it('a direct deposit from an unknown payer is not mistaken for a deposit at the bank', () => {
    const r = classifyDeposit(credit({ category: 'ach_credit', description: 'DIRECT DEPOSIT UNKNOWN CO' }), ctxFor('W2'))
    expect(r).toMatchObject({ included: false, needsReview: true })
  })

  it('a deposit at the bank sent by the co-applicant name is still the co-applicant', () => {
    const r = classifyDeposit(credit({ category: 'cash_atm_deposit', description: 'Deposit Carlos Gil Perez' }), ctxFor('W2'))
    expect(r).toMatchObject({ included: false, ruleCode: 'co_applicant' })
  })
})
