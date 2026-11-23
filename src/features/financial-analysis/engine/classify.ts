import type { Applicant, ClassifiedDeposit, Credit, DepositCategory, RuleCode, RulesConfig } from '../types'
import { namesMatch, namesMatchPartially, normalizeName } from './names'

export interface ClassifyContext {
  applicant: Applicant
  coApplicantNames: string[]
  config: RulesConfig
  rent?: number
}

export type Classification = Pick<ClassifiedDeposit, 'included' | 'source' | 'ruleReason' | 'ruleCode' | 'ruleParam' | 'needsReview'>

const BANK_DEPOSIT_CATEGORIES: DepositCategory[] = ['cash_atm_deposit', 'mobile_check_deposit', 'branch_deposit']

// Only person-to-person style credits can be the applicant sending money to themselves. ACH credits
// (payroll, benefits) and bank adjustments print the account holder name on every line.
const SELF_TRANSFER_CATEGORIES: DepositCategory[] = ['zelle_p2p', 'other', 'wire']

const include = (source: Classification['source'], ruleCode: RuleCode, ruleReason: string, ruleParam: string | null = null): Classification => ({
  included: true, source, ruleReason, ruleCode, ruleParam, needsReview: false,
})
const exclude = (ruleCode: RuleCode, ruleReason: string): Classification => ({
  included: false, source: null, ruleReason, ruleCode, ruleParam: null, needsReview: false,
})
const review = (ruleCode: RuleCode, ruleReason: string): Classification => ({
  included: false, source: null, ruleReason, ruleCode, ruleParam: null, needsReview: true,
})

// The reader sometimes leaves a deposit made at the bank as "other" or "ACH". "Direct deposit" is payroll, so it is not here.
const BANK_DEPOSIT_TEXT =
  /\b(?:atm|mobile|remote|branch|counter|cash|check|cheque)\s+(?:deposit|credit)\b|\bdeposit\s+(?:atm|mobile|remote|branch|check)\b|\bbkofamerica\s+(?:atm|mobile)\b/i

const isBankDeposit = (credit: Credit): boolean =>
  BANK_DEPOSIT_CATEGORIES.includes(credit.category) ||
  ((credit.category === 'other' || credit.category === 'ach_credit') && BANK_DEPOSIT_TEXT.test(credit.description))

const matchesCredit = (listed: string, credit: Credit): boolean =>
  namesMatch(listed, credit.counterparty ?? '') || namesMatch(listed, credit.description)

// A W2 rarely deposits a sum of this size from wages, so the agent decides whether it is income.
function isLargeForW2(credit: Credit, { applicant, config, rent }: ClassifyContext): boolean {
  if (applicant.incomeType !== 'W2' || rent === undefined || !(config.largeDepositRentMultiple > 0)) return false
  return credit.amount >= config.largeDepositRentMultiple * rent
}

// For people (the applicant and the co-applicants), whose names the bank may print incompletely.
const matchesPerson = (name: string, credit: Credit): boolean =>
  matchesCredit(name, credit) ||
  namesMatchPartially(name, credit.counterparty ?? '') ||
  namesMatchPartially(name, credit.description)

function matchesLinkedDescriptor(descriptors: string[], credit: Credit): boolean {
  const haystack = `${normalizeName(credit.description)} ${normalizeName(credit.counterparty ?? '')}`
  return descriptors.some((descriptor) => {
    const needle = normalizeName(descriptor)
    return needle !== '' && haystack.includes(needle)
  })
}

function classifyWire({ applicant, config }: ClassifyContext): Classification {
  if (applicant.incomeType !== '1099') return exclude('wire_unlisted', 'Wire from a source that is not listed')
  if (config.wireIn1099 === 'include') return include('self_employed', 'wire_1099_included', '1099: incoming wire counted by policy')
  if (config.wireIn1099 === 'exclude') return exclude('wire_1099_excluded', '1099: incoming wire excluded by policy')
  return review('wire_1099_review', '1099: incoming wire, agent must decide')
}

function classifyUnlisted(credit: Credit, { applicant, config }: ClassifyContext): Classification {
  const is1099 = applicant.incomeType === '1099'
  if (credit.category === 'zelle_p2p') {
    if (!is1099) return exclude('p2p_unlisted', 'P2P from a person who is not the employer or listed other income')
    if (config.p2pIn1099 === 'include') return include('self_employed', 'p2p_1099_included', '1099: P2P payment counted by policy')
    if (config.p2pIn1099 === 'exclude') return exclude('p2p_1099_excluded', '1099: P2P payment excluded by policy')
    return review('p2p_1099_review', '1099: P2P payment from an unlisted person, agent must decide')
  }
  if (is1099) return include('self_employed', 'third_party_1099', '1099: income from a third party')
  return review('unlisted_review', 'Deposit from an unlisted source, agent must decide')
}

export function classifyDeposit(credit: Credit, ctx: ClassifyContext): Classification {
  const { applicant, coApplicantNames, config } = ctx

  if (applicant.excludedSources.some((source) => matchesCredit(source, credit))) {
    return exclude('source_excluded', 'Source marked as not income')
  }
  // A payer the agent listed or marked as income wins over every automatic rule below.
  const otherSource = applicant.otherIncome.find((name) => matchesCredit(name, credit))
  if (otherSource) return include(`other_income:${otherSource}`, 'other_income', `Deposit from other income: ${otherSource}`, otherSource)
  if (credit.category === 'internal_transfer') {
    return exclude('internal_transfer', 'Internal transfer between own accounts')
  }
  if (coApplicantNames.some((name) => matchesPerson(name, credit))) {
    return exclude('co_applicant', 'Payment from a co-applicant')
  }
  if (matchesLinkedDescriptor(applicant.linkedDescriptors, credit) || matchesCredit(applicant.employer, credit)) {
    return include('employer', 'employer', 'Deposit from the primary employer')
  }

  // Payroll processors deposit under their own name, not the employer's, and print the employee name on the line.
  if (credit.category === 'payroll' && matchesPerson(applicant.name, credit)) {
    return include('employer', 'payroll_applicant', 'Payroll deposit in the applicant name')
  }
  if (isBankDeposit(credit)) {
    return isLargeForW2(credit, ctx)
      ? review('large_deposit_review', 'Large deposit at the bank, agent must decide')
      : include('bank_deposit', 'bank_deposit', 'Deposit made directly at the bank')
  }
  if (SELF_TRANSFER_CATEGORIES.includes(credit.category) && matchesPerson(applicant.name, credit)) {
    return exclude('self_transfer', 'Internal transfer from the applicant themselves')
  }

  switch (credit.category) {
    case 'cashback_reward':
      return config.countCashRewards
        ? include('bank_deposit', 'cash_reward_counted', 'Cash reward counted by policy')
        : exclude('cash_reward', 'Cash reward or cashback')
    case 'interest':
      return exclude('interest', 'Interest')
    case 'refund_reversal':
      return exclude('refund', 'Refund or reversal')
    case 'wire':
      return classifyWire(ctx)
    default:
      return classifyUnlisted(credit, ctx)
  }
}
