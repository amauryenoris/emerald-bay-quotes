import type { IncomeType } from './types'

export const MAX_APPLICANTS = 4

export interface ApplicantForm {
  id: string
  name: string
  isIncomeProducing: boolean
  incomeType: IncomeType | ''
  employer: string
  hasOtherIncome: boolean
  otherIncome: string[]
  files: File[]
}

export interface ApplicationForm {
  applicationDate: string
  applicationNo: string
  model: string
  building: string
  unitNumber: string
  rent: string
  cScore: string
}

export const emptyApplication = (): ApplicationForm => ({
  applicationDate: '',
  applicationNo: '',
  model: '',
  building: '',
  unitNumber: '',
  rent: '',
  cScore: '',
})

export const emptyApplicant = (id: string): ApplicantForm => ({
  id,
  name: '',
  isIncomeProducing: true,
  incomeType: '',
  employer: '',
  hasOtherIncome: false,
  otherIncome: [],
  files: [],
})
