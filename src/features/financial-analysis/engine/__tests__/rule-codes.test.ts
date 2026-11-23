import { describe, it, expect } from 'vitest'
import { classifyDeposit } from '../classify'
import { DEFAULT_RULES } from '../config'
import type { Applicant, Credit } from '../../types'

const applicant: Applicant = {
  id: 'a1', name: 'Chabely Lazaga', isIncomeProducing: true, incomeType: 'W2', employer: 'Lazaga Behavioral Services',
  otherIncome: ['Milagros Ravelo Perez'], linkedDescriptors: [], excludedSources: [],
}
const ctx = { applicant, coApplicantNames: ['Carlos Gil Perez'], config: DEFAULT_RULES }
const credit = (over: Partial<Credit>): Credit => ({
  id: 'x', statementId: 's', date: '2026-07-10', description: '', amount: 10, counterparty: null, category: 'other', ...over,
})

describe('every classification carries a stable rule code for translation', () => {
  it.each([
    ['employer', credit({ category: 'payroll', description: 'INDN:LAZAGA BEHAVIORAL SERV' }), 'employer', null],
    ['other income', credit({ category: 'zelle_p2p', counterparty: 'Milagros Ravelo Perez' }), 'other_income', 'Milagros Ravelo Perez'],
    ['bank deposit', credit({ category: 'cash_atm_deposit' }), 'bank_deposit', null],
    ['co-applicant', credit({ category: 'zelle_p2p', counterparty: 'Carlos Gil Perez' }), 'co_applicant', null],
    ['self transfer', credit({ category: 'zelle_p2p', counterparty: 'Chabely Lazaga' }), 'self_transfer', null],
    ['internal category', credit({ category: 'internal_transfer' }), 'internal_transfer', null],
    ['cash reward', credit({ category: 'cashback_reward' }), 'cash_reward', null],
    ['unlisted p2p (W2)', credit({ category: 'zelle_p2p', counterparty: 'Someone Else' }), 'p2p_unlisted', null],
    ['unknown ach', credit({ category: 'ach_credit', counterparty: 'Unknown Co' }), 'unlisted_review', null],
  ])('%s', (_label, c, code, param) => {
    expect(classifyDeposit(c, ctx)).toMatchObject({ ruleCode: code, ruleParam: param })
  })
})
