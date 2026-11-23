import { describe, it, expect } from 'vitest'
import { namesMatchPartially } from '../names'
import { classifyDeposit } from '../classify'
import { DEFAULT_RULES } from '../config'
import type { Applicant, Credit } from '../../types'

describe('namesMatchPartially', () => {
  it('matches when the bank prints only the given name and one surname', () => {
    expect(namesMatchPartially('Mariam Daisy Cea Martin', 'C1203 ALLARIAN R DES:PAYROLL INDN:CEA MARIAM CO')).toBe(true)
  })

  it('matches a cut-short given name and a reversed order', () => {
    expect(namesMatchPartially('Osmay Figueroa', 'Dos of Hialeah I Payroll Figueroa, Osma')).toBe(true)
  })

  it('ignores a trailing initial', () => {
    expect(namesMatchPartially('Mariam Daisy Cea Martin', 'Zelle Credit From Mariam Cea M')).toBe(true)
  })

  it('does not confuse a relative who shares the surnames', () => {
    expect(namesMatchPartially('Chabely Lazaga Ravelo', 'Zelle payment from Sheyla Lazaga Ravelo')).toBe(false)
    expect(namesMatchPartially('Carlos Gil Perez', 'Zelle from Milagros Ravelo Perez')).toBe(false)
  })

  it('needs the given name even when both surnames appear', () => {
    expect(namesMatchPartially('Mariam Cea Martin', 'Payroll CEA MARTIN')).toBe(false)
  })

  it('needs more than the given name alone', () => {
    expect(namesMatchPartially('Mariam Daisy Cea Martin', 'Zelle from Mariam Lopez')).toBe(false)
  })

  it('falls back to a plain match for one-word names and empty names', () => {
    expect(namesMatchPartially('Madonna', 'Zelle from Madonna')).toBe(true)
    expect(namesMatchPartially('', 'anything')).toBe(false)
  })
})

describe('partial names in the rules', () => {
  const applicant: Applicant = {
    id: 'a1', name: 'Mariam Daisy Cea Martin', isIncomeProducing: true, incomeType: 'W2', employer: 'Susana Wesley Health Center',
    otherIncome: [], linkedDescriptors: [], excludedSources: [],
  }
  const ctx = (over: Partial<Applicant> = {}, coApplicantNames: string[] = ['Osmay Figueroa']) => ({
    applicant: { ...applicant, ...over }, coApplicantNames, config: DEFAULT_RULES,
  })
  const credit = (over: Partial<Credit>): Credit => ({
    id: 'x', statementId: 's', date: '2026-05-01', description: '', amount: 1139.99, counterparty: null, category: 'payroll', ...over,
  })

  it('counts payroll printed with only part of the applicant name', () => {
    const r = classifyDeposit(credit({ description: 'C1203 ALLARIAN R DES:PAYROLL ID:2669462 INDN:CEA MARIAM CO', counterparty: 'C1203 ALLARIAN R' }), ctx())
    expect(r).toMatchObject({ included: true, ruleCode: 'payroll_applicant', needsReview: false })
  })

  it('recognises the co-applicant by a partial name, so a 1099 does not count it', () => {
    const r = classifyDeposit(
      credit({ category: 'zelle_p2p', description: 'Zelle Credit From Osma Figueroa', counterparty: 'Osma Figueroa' }),
      ctx({ incomeType: '1099' }),
    )
    expect(r).toMatchObject({ included: false, ruleCode: 'co_applicant' })
  })

  it('recognises the applicant own Zelle by a partial name', () => {
    const r = classifyDeposit(credit({ category: 'zelle_p2p', description: 'Zelle from Mariam Cea', counterparty: 'Mariam Cea' }), ctx())
    expect(r).toMatchObject({ included: false, ruleCode: 'self_transfer' })
  })

  it('still counts, for a 1099, a relative that shares the surnames', () => {
    const r = classifyDeposit(
      credit({ category: 'zelle_p2p', description: 'Zelle from Sheyla Cea Martin', counterparty: 'Sheyla Cea Martin' }),
      ctx({ incomeType: '1099' }),
    )
    expect(r).toMatchObject({ included: true, source: 'self_employed' })
  })

  it('does not take a benefit deposit for a self transfer just because it prints the applicant name', () => {
    const ssa = credit({
      category: 'ach_credit', amount: 963, counterparty: 'SSA TREAS 310',
      description: 'SSA TREAS 310 DES:XXSOC SEC ID:XXXXXXXXXC1 SSA INDN:MARIAM CEA FOR CO ID:9031736013 PPD',
    })
    expect(classifyDeposit(ssa, ctx())).toMatchObject({ included: false, needsReview: true, ruleCode: 'unlisted_review' })
    expect(classifyDeposit(ssa, ctx({ incomeType: '1099' }))).toMatchObject({ included: true })
  })

  it('lets the agent mark that sender as income', () => {
    const ssa = credit({ category: 'ach_credit', amount: 963, counterparty: 'SSA TREAS 310', description: 'SSA TREAS 310 SSA INDN:MARIAM CEA' })
    expect(classifyDeposit(ssa, ctx({ otherIncome: ['SSA TREAS 310'] }))).toMatchObject({ included: true, ruleCode: 'other_income' })
  })
})
