import type {
  AnalysisInput,
  AnalysisResult,
  AnalysisStatus,
  Applicant,
  ApplicantResult,
  ClassifiedDeposit,
  CoverageWarning,
  Credit,
  RulesConfig,
  Statement,
} from '../types'
import { classifyDeposit } from './classify'
import { DEFAULT_RULES } from './config'
import { checkCoverage, checkHolderNames, checkMissingStatements } from './coverage'
import { analysisMonths } from './months'

export { DEFAULT_RULES } from './config'
export { analysisMonths } from './months'
export { classifyDeposit } from './classify'
export { checkCoverage } from './coverage'
export { namesMatch, normalizeName } from './names'

const MONTHS_IN_ANALYSIS = 6
const toCents = (amount: number): number => Math.round(amount * 100)
const toDollars = (cents: number): number => cents / 100

// Rounded like the worksheet, except that a ratio below the threshold never reads as having reached it.
export function formatRatio(ratio: number, threshold: number = DEFAULT_RULES.approvalThreshold): string {
  const rounded = Math.round(ratio * 100) / 100
  const shown = ratio < threshold && rounded >= threshold ? Math.floor(ratio * 100 + 1e-9) / 100 : rounded
  return shown.toFixed(2)
}

interface Lookup {
  statements: Map<string, Statement>
  applicants: Map<string, Applicant>
}

function classifyCredit(
  credit: Credit,
  lookup: Lookup,
  allApplicants: Applicant[],
  config: RulesConfig,
  overrides: Record<string, boolean>,
  rent: number,
): ClassifiedDeposit | null {
  const statement = lookup.statements.get(credit.statementId)
  const applicant = statement && lookup.applicants.get(statement.applicantId)
  if (!statement || !applicant || !applicant.isIncomeProducing) return null

  const coApplicantNames = allApplicants.filter((a) => a.id !== applicant.id).map((a) => a.name)
  const base = classifyDeposit(credit, { applicant, coApplicantNames, config, rent })
  const override = overrides[credit.id]
  const isOverridden = override !== undefined

  return {
    id: credit.id,
    applicantId: applicant.id,
    accountId: statement.accountId,
    month: credit.date.slice(0, 7),
    date: credit.date,
    description: credit.description,
    amount: credit.amount,
    counterparty: credit.counterparty,
    category: credit.category,
    ...(isOverridden
      ? {
          included: override,
          source: override ? base.source : null,
          ruleReason: override ? 'Manually included by agent' : 'Manually excluded by agent',
          ruleCode: override ? ('manual_include' as const) : ('manual_exclude' as const),
          ruleParam: null,
          needsReview: false,
        }
      : base),
    isOverridden,
  }
}

function summarizeApplicant(
  applicant: Applicant,
  deposits: ClassifiedDeposit[],
  months: string[],
  rent: number,
): ApplicantResult {
  const centsByMonth = Object.fromEntries(months.map((m) => [m, 0]))
  for (const d of deposits) {
    if (d.applicantId === applicant.id && d.included) centsByMonth[d.month] += toCents(d.amount)
  }
  const sixMonthCents = Object.values(centsByMonth).reduce((a, b) => a + b, 0)
  return {
    applicantId: applicant.id,
    monthTotals: Object.fromEntries(months.map((m) => [m, toDollars(centsByMonth[m])])),
    monthItrr: Object.fromEntries(months.map((m) => [m, toDollars(centsByMonth[m]) / rent])),
    sixMonthTotal: toDollars(sixMonthCents),
    sixMonthItrr: toDollars(sixMonthCents) / (rent * MONTHS_IN_ANALYSIS),
  }
}

// Missing statements and pending deposits can only add income, so they matter only
// when the counted income is below the threshold. A reconciliation mismatch means the
// extraction itself is unreliable, so it always needs review.
function decideStatus(
  combinedItrr: number,
  combinedCents: number,
  rent: number,
  warnings: CoverageWarning[],
  reviewCount: number,
  config: RulesConfig,
): { status: AnalysisStatus; reason: string } {
  if (warnings.some((w) => w.kind === 'totals_mismatch')) {
    return { status: 'Needs review', reason: 'Statement totals do not match the extracted deposits' }
  }
  const requiredCents = toCents(config.approvalThreshold * rent * MONTHS_IN_ANALYSIS)
  const threshold = config.approvalThreshold.toFixed(1)
  const ratio = formatRatio(combinedItrr, config.approvalThreshold)
  if (combinedCents >= requiredCents) return { status: 'Approved', reason: `Combined ITRR ${ratio} ≥ ${threshold}` }

  const gapCount = warnings.filter((w) => w.kind === 'gap' || w.kind === 'no_statements').length
  if (gapCount > 0 || reviewCount > 0) {
    return {
      status: 'Needs review',
      reason: `Combined ITRR ${ratio} < ${threshold}; coverage gaps: ${gapCount}; deposits pending review: ${reviewCount}`,
    }
  }
  return { status: 'Denied', reason: `Combined ITRR ${ratio} < ${threshold}` }
}

export function analyze(input: AnalysisInput): AnalysisResult {
  if (!(input.rent > 0)) throw new Error('Rent must be greater than zero')

  const config: RulesConfig = { ...DEFAULT_RULES, ...input.config }
  const months = input.months ?? analysisMonths(input.applicationDate)
  const lookup: Lookup = {
    statements: new Map(input.statements.map((s) => [s.id, s])),
    applicants: new Map(input.applicants.map((a) => [a.id, a])),
  }

  const deposits = input.credits
    .filter((c) => months.includes(c.date.slice(0, 7)))
    .map((c) => classifyCredit(c, lookup, input.applicants, config, input.overrides ?? {}, input.rent))
    .filter((d): d is ClassifiedDeposit => d !== null)

  const applicants = input.applicants.map((a) => summarizeApplicant(a, deposits, months, input.rent))
  const combinedCents = applicants.reduce((sum, a) => sum + toCents(a.sixMonthTotal), 0)
  const combinedItrr = toDollars(combinedCents) / (input.rent * MONTHS_IN_ANALYSIS)

  const warnings = [
    ...checkMissingStatements(months, input.applicants, input.statements),
    ...checkHolderNames(input.applicants, input.statements),
    ...checkCoverage(months, input.statements, input.credits, config.totalsTolerance),
  ]
  const reviewCount = deposits.filter((d) => d.needsReview).length

  return {
    months,
    deposits,
    applicants,
    combinedTotal: toDollars(combinedCents),
    combinedItrr,
    warnings,
    reviewCount,
    ...decideStatus(combinedItrr, combinedCents, input.rent, warnings, reviewCount, config),
  }
}
