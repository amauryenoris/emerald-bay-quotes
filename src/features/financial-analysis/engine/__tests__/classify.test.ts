import { describe, it, expect } from 'vitest'
import { classifyDeposit } from '../classify'
import { DEFAULT_RULES } from '../config'
import type { Applicant, Credit } from '../../types'

const applicant: Applicant = {
  id: 'a1',
  name: 'Chabely Lazaga',
  isIncomeProducing: true,
  incomeType: 'W2',
  employer: 'Lazaga Behavioral Services',
  otherIncome: ['Milagros Ravelo Perez'],
  linkedDescriptors: [],
  excludedSources: [],
}

const ctx = (overrides: Partial<Applicant> = {}, coApplicants: string[] = ['Carlos J. Gil Perez']) => ({
  applicant: { ...applicant, ...overrides },
  coApplicantNames: coApplicants,
  config: DEFAULT_RULES,
})

const credit = (over: Partial<Credit>): Credit => ({
  id: 'x',
  statementId: 's',
  date: '2026-07-10',
  description: '',
  amount: 100,
  counterparty: null,
  category: 'other',
  ...over,
})

describe('classifyDeposit', () => {
  it('includes employer payroll matched through the INDN descriptor', () => {
    const r = classifyDeposit(
      credit({ category: 'payroll', description: 'BEHAVIOR PROFESS DES:PAYROLL INDN:LAZAGA BEHAVIORAL SERV CO', counterparty: 'BEHAVIOR PROFESS' }),
      ctx(),
    )
    expect(r).toMatchObject({ included: true, source: 'employer', needsReview: false })
  })

  it('includes payroll through a manually linked descriptor', () => {
    const r = classifyDeposit(
      credit({ category: 'payroll', description: 'ACME PAYROLL 123' }),
      ctx({ linkedDescriptors: ['ACME PAYROLL'] }),
    )
    expect(r).toMatchObject({ included: true, source: 'employer' })
  })

  it('does not treat payroll with the applicant own name in INDN as an internal transfer', () => {
    const r = classifyDeposit(
      credit({ category: 'payroll', description: 'ACME DES:PAYROLL INDN:CHABELY LAZAGA', counterparty: 'ACME' }),
      ctx({ employer: 'Acme' }),
    )
    expect(r).toMatchObject({ included: true, source: 'employer' })
  })

  it.each(['cash_atm_deposit', 'mobile_check_deposit', 'branch_deposit'] as const)('includes %s as a bank deposit', (category) => {
    expect(classifyDeposit(credit({ category }), ctx())).toMatchObject({ included: true, source: 'bank_deposit' })
  })

  it('includes Zelle from a listed other-income payer, even for small amounts', () => {
    const r = classifyDeposit(
      credit({ category: 'zelle_p2p', amount: 44, description: 'Zelle payment from Milagros Ravelo Perez', counterparty: 'Milagros Ravelo Perez' }),
      ctx(),
    )
    expect(r).toMatchObject({ included: true, source: 'other_income:Milagros Ravelo Perez' })
  })

  it('excludes Zelle from the applicant themselves as an internal transfer', () => {
    const r = classifyDeposit(
      credit({ category: 'zelle_p2p', description: 'Zelle payment from CHABELY LAZAGA', counterparty: 'CHABELY LAZAGA' }),
      ctx(),
    )
    expect(r).toMatchObject({ included: false, needsReview: false })
    expect(r.ruleReason).toMatch(/internal/i)
  })

  it('excludes transfers categorised as internal', () => {
    const r = classifyDeposit(credit({ category: 'internal_transfer', description: 'Online Banking transfer from SAV 1234' }), ctx())
    expect(r.included).toBe(false)
  })

  it('excludes Zelle from a co-applicant', () => {
    const r = classifyDeposit(
      credit({ category: 'zelle_p2p', description: 'Zelle from Carlos Gil Perez', counterparty: 'Carlos Gil Perez' }),
      ctx(),
    )
    expect(r).toMatchObject({ included: false, needsReview: false })
    expect(r.ruleReason).toMatch(/co-applicant/i)
  })

  it('excludes unlisted P2P for W2 without review', () => {
    const r = classifyDeposit(
      credit({ category: 'zelle_p2p', description: 'Zelle from Alondra Lopez', counterparty: 'Alondra Lopez' }),
      ctx(),
    )
    expect(r).toMatchObject({ included: false, needsReview: false })
  })

  it('counts unlisted P2P for 1099 by default', () => {
    const r = classifyDeposit(
      credit({ category: 'zelle_p2p', description: 'Zelle from Alondra Lopez', counterparty: 'Alondra Lopez' }),
      ctx({ incomeType: '1099' }),
    )
    expect(r).toMatchObject({ included: true, source: 'self_employed', needsReview: false })
  })

  it('honours the 1099 P2P policy from config', () => {
    const base = credit({ category: 'zelle_p2p', description: 'Zelle from Alondra Lopez', counterparty: 'Alondra Lopez' })
    const context = ctx({ incomeType: '1099' })
    expect(classifyDeposit(base, { ...context, config: { ...DEFAULT_RULES, p2pIn1099: 'review' } })).toMatchObject({ included: false, needsReview: true })
    expect(classifyDeposit(base, { ...context, config: { ...DEFAULT_RULES, p2pIn1099: 'exclude' } })).toMatchObject({ included: false, needsReview: false })
  })

  it('includes non-P2P third-party income for 1099', () => {
    const r = classifyDeposit(
      credit({ category: 'ach_credit', description: 'STRIPE TRANSFER', counterparty: 'Stripe' }),
      ctx({ incomeType: '1099' }),
    )
    expect(r).toMatchObject({ included: true, source: 'self_employed' })
  })

  it('flags unknown ACH for W2 for review', () => {
    const r = classifyDeposit(credit({ category: 'ach_credit', description: 'UNKNOWN CO', counterparty: 'Unknown Co' }), ctx())
    expect(r).toMatchObject({ included: false, needsReview: true })
  })

  it('excludes cash rewards by default and includes them when configured', () => {
    const c = credit({ category: 'cashback_reward', description: 'Bank of America DES:CASHREWARD' })
    expect(classifyDeposit(c, ctx())).toMatchObject({ included: false })
    expect(classifyDeposit(c, { ...ctx(), config: { ...DEFAULT_RULES, countCashRewards: true } })).toMatchObject({ included: true })
  })

  it.each(['interest', 'refund_reversal', 'wire'] as const)('excludes %s from unlisted sources', (category) => {
    expect(classifyDeposit(credit({ category }), ctx())).toMatchObject({ included: false, needsReview: false })
  })

  it('respects sources the agent marked as not income', () => {
    const r = classifyDeposit(
      credit({ category: 'payroll', description: 'BEHAVIOR PROFESS INDN:LAZAGA BEHAVIORAL SERV', counterparty: 'BEHAVIOR PROFESS' }),
      ctx({ excludedSources: ['Behavior Profess'] }),
    )
    expect(r).toMatchObject({ included: false, needsReview: false })
  })
})
