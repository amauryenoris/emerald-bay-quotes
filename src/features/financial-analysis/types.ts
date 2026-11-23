export type IncomeType = 'W2' | '1099'

export type DepositCategory =
  | 'payroll'
  | 'ach_credit'
  | 'zelle_p2p'
  | 'cash_atm_deposit'
  | 'mobile_check_deposit'
  | 'branch_deposit'
  | 'internal_transfer'
  | 'wire'
  | 'cashback_reward'
  | 'interest'
  | 'refund_reversal'
  | 'other'

export type DepositSource = 'employer' | 'bank_deposit' | 'self_employed' | `other_income:${string}`

export interface Applicant {
  id: string
  name: string
  isIncomeProducing: boolean
  incomeType: IncomeType
  employer: string
  otherIncome: string[]
  linkedDescriptors: string[]
  excludedSources: string[]
}

export interface Statement {
  id: string
  applicantId: string
  accountId: string
  bank: string
  last4: string
  periodStart: string
  periodEnd: string
  totalDepositsReported: number | null
  accountHolder?: string
}

export interface Credit {
  id: string
  statementId: string
  date: string
  description: string
  amount: number
  counterparty: string | null
  category: DepositCategory
}

export type P2pIn1099Policy = 'review' | 'include' | 'exclude'

export interface RulesConfig {
  countCashRewards: boolean
  maxDepositSlots: number
  p2pIn1099: P2pIn1099Policy
  wireIn1099: P2pIn1099Policy
  largeDepositRentMultiple: number
  approvalThreshold: number
  totalsTolerance: number
}

export type RuleCode =
  | 'source_excluded'
  | 'internal_transfer'
  | 'co_applicant'
  | 'employer'
  | 'other_income'
  | 'payroll_applicant'
  | 'bank_deposit'
  | 'large_deposit_review'
  | 'self_transfer'
  | 'cash_reward_counted'
  | 'cash_reward'
  | 'interest'
  | 'refund'
  | 'wire_unlisted'
  | 'wire_1099_included'
  | 'wire_1099_excluded'
  | 'wire_1099_review'
  | 'p2p_unlisted'
  | 'p2p_1099_included'
  | 'p2p_1099_excluded'
  | 'p2p_1099_review'
  | 'third_party_1099'
  | 'unlisted_review'
  | 'manual_include'
  | 'manual_exclude'

export interface ClassifiedDeposit {
  id: string
  applicantId: string
  accountId: string
  month: string
  date: string
  description: string
  amount: number
  counterparty: string | null
  category: DepositCategory
  included: boolean
  source: DepositSource | null
  ruleReason: string
  ruleCode: RuleCode
  ruleParam: string | null
  needsReview: boolean
  isOverridden: boolean
}

export interface CoverageGap {
  accountId: string
  applicantId: string
  from: string
  to: string
}

export interface CoverageWarning {
  kind: 'gap' | 'out_of_range' | 'totals_mismatch' | 'no_statements' | 'name_mismatch'
  accountId: string
  applicantId: string
  message: string
  detail?: string
  statementId?: string
  from?: string
  to?: string
}

export type AnalysisStatus = 'Approved' | 'Denied' | 'Needs review'

export interface ApplicantResult {
  applicantId: string
  monthTotals: Record<string, number>
  monthItrr: Record<string, number>
  sixMonthTotal: number
  sixMonthItrr: number
}

export interface AnalysisInput {
  applicationDate: string
  rent: number
  months?: string[]
  applicants: Applicant[]
  statements: Statement[]
  credits: Credit[]
  overrides?: Record<string, boolean>
  config?: Partial<RulesConfig>
}

export interface AnalysisResult {
  months: string[]
  deposits: ClassifiedDeposit[]
  applicants: ApplicantResult[]
  combinedTotal: number
  combinedItrr: number
  status: AnalysisStatus
  reason: string
  warnings: CoverageWarning[]
  reviewCount: number
}
