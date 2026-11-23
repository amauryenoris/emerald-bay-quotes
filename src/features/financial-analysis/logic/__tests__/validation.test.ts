import { describe, it, expect } from 'vitest'
import { validateForm } from '../validation'
import { emptyApplicant, emptyApplication, type ApplicantForm, type ApplicationForm } from '../../formTypes'

const application = (over: Partial<ApplicationForm> = {}): ApplicationForm => ({
  ...emptyApplication(), applicationDate: '2026-10-12', rent: '2000', ...over,
})
const applicant = (over: Partial<ApplicantForm> = {}): ApplicantForm => ({
  ...emptyApplicant('a1'), name: 'Ana Perez', incomeType: 'W2', ...over,
})

describe('validateForm', () => {
  it('accepts a complete form', () => {
    expect(validateForm(application(), [applicant()])).toEqual([])
  })

  it('does not require statements: the analysis runs with what is uploaded', () => {
    expect(validateForm(application(), [applicant({ files: [] })])).toEqual([])
  })

  it('requires the application date and a positive rent', () => {
    expect(validateForm(application({ applicationDate: '' }), [applicant()])).toContain('fa.validation.date')
    expect(validateForm(application({ rent: '' }), [applicant()])).toContain('fa.validation.rent')
    expect(validateForm(application({ rent: '0' }), [applicant()])).toContain('fa.validation.rent')
    expect(validateForm(application({ rent: 'abc' }), [applicant()])).toContain('fa.validation.rent')
  })

  it('requires at least one applicant with a name', () => {
    expect(validateForm(application(), [applicant({ name: '  ' })])).toContain('fa.validation.applicant')
  })

  it('forces the W2 or 1099 answer for every income producing applicant', () => {
    expect(validateForm(application(), [applicant({ incomeType: '' })])).toContain('fa.validation.type')
  })

  it('does not ask W2 or 1099 for non income producing applicants', () => {
    const errors = validateForm(application(), [applicant(), { ...applicant({ name: 'Luis', isIncomeProducing: false, incomeType: '' }), id: 'a2' }])
    expect(errors).toEqual([])
  })

  it('requires at least one income producing applicant', () => {
    expect(validateForm(application(), [applicant({ isIncomeProducing: false })])).toContain('fa.validation.income')
  })

  it('ignores applicants without a name', () => {
    expect(validateForm(application(), [applicant(), { ...applicant({ name: '', incomeType: '' }), id: 'a2' }])).toEqual([])
  })
})
