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
  otherIncome: [],
  linkedDescriptors: [],
  excludedSources: [],
}

const ctx = { applicant, coApplicantNames: [] as string[], config: DEFAULT_RULES }

const zelle = (counterparty: string): Credit => ({
  id: 'z', statementId: 's', date: '2026-07-10', amount: 3000,
  description: `Zelle payment from ${counterparty} Conf# abc`, counterparty, category: 'zelle_p2p',
})

describe('Zelle from the employer vs from the applicant themselves', () => {
  it('counts a Zelle sent by the employer, even when it is the applicant own company', () => {
    expect(classifyDeposit(zelle('LAZAGA BEHAVIORAL SERVICES INC'), ctx)).toMatchObject({
      included: true, source: 'employer', needsReview: false,
    })
  })

  it('does not count a Zelle the applicant sends themselves from another account', () => {
    expect(classifyDeposit(zelle('CHABELY LAZAGA'), ctx)).toMatchObject({ included: false, needsReview: false })
  })
})
