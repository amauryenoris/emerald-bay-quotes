import type { ApplicantForm, ApplicationForm } from '../formTypes'

export type ValidationKey =
  | 'fa.validation.date'
  | 'fa.validation.rent'
  | 'fa.validation.applicant'
  | 'fa.validation.type'
  | 'fa.validation.income'

/** Missing statements are not validated here on purpose: the analysis runs and alerts afterwards. */
export function validateForm(application: ApplicationForm, applicants: ApplicantForm[]): ValidationKey[] {
  const errors: ValidationKey[] = []
  if (!application.applicationDate) errors.push('fa.validation.date')
  if (!(Number(application.rent) > 0)) errors.push('fa.validation.rent')

  const named = applicants.filter((a) => a.name.trim() !== '')
  const earners = named.filter((a) => a.isIncomeProducing)
  if (named.length === 0) errors.push('fa.validation.applicant')
  else if (earners.length === 0) errors.push('fa.validation.income')
  if (earners.some((a) => a.incomeType === '')) errors.push('fa.validation.type')
  return errors
}
