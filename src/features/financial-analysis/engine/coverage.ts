import type { Applicant, CoverageWarning, Credit, Statement } from '../types'
import { monthsRange } from './months'
import { DEFAULT_RULES } from './config'
import { namesMatch, namesMatchPartially } from './names'

const MS_PER_DAY = 86_400_000

const toDay = (iso: string): number => Date.parse(`${iso}T00:00:00Z`) / MS_PER_DAY
const fromDay = (day: number): string => new Date(day * MS_PER_DAY).toISOString().slice(0, 10)

interface Interval { start: number; end: number }

function mergeIntervals(intervals: Interval[]): Interval[] {
  const sorted = [...intervals].sort((a, b) => a.start - b.start)
  return sorted.reduce<Interval[]>((merged, current) => {
    const last = merged[merged.length - 1]
    if (last && current.start <= last.end + 1) {
      return [...merged.slice(0, -1), { start: last.start, end: Math.max(last.end, current.end) }]
    }
    return [...merged, current]
  }, [])
}

function findGaps(merged: Interval[], window: Interval): Interval[] {
  const gaps: Interval[] = []
  let cursor = window.start
  for (const interval of merged) {
    if (interval.start > cursor) gaps.push({ start: cursor, end: interval.start - 1 })
    cursor = Math.max(cursor, interval.end + 1)
  }
  if (cursor <= window.end) gaps.push({ start: cursor, end: window.end })
  return gaps
}

function accountWarnings(accountId: string, statements: Statement[], window: Interval): CoverageWarning[] {
  const applicantId = statements[0].applicantId
  const inRange = statements.filter((s) => overlapsWindow(s, window))
  const outOfRange = statements
    .filter((s) => !inRange.includes(s))
    .map<CoverageWarning>((s) => ({
      kind: 'out_of_range',
      accountId,
      applicantId,
      statementId: s.id,
      from: s.periodStart,
      to: s.periodEnd,
      message: `Account ${accountId}: statement ${s.periodStart} to ${s.periodEnd} is outside the analysis period and was ignored`,
    }))

  if (inRange.length === 0) return outOfRange

  const merged = mergeIntervals(
    inRange.map((s) => ({
      start: Math.max(toDay(s.periodStart), window.start),
      end: Math.min(toDay(s.periodEnd), window.end),
    })),
  )
  const gaps = findGaps(merged, window).map<CoverageWarning>((gap) => ({
    kind: 'gap',
    accountId,
    applicantId,
    from: fromDay(gap.start),
    to: fromDay(gap.end),
    message: `Account ${accountId}: no statement covers ${fromDay(gap.start)} to ${fromDay(gap.end)}`,
  }))
  return [...outOfRange, ...gaps]
}

function totalsWarnings(statements: Statement[], credits: Credit[], window: Interval, tolerance: number): CoverageWarning[] {
  return statements.flatMap<CoverageWarning>((s) => {
    const isIgnored = toDay(s.periodEnd) < window.start || toDay(s.periodStart) > window.end
    if (isIgnored || s.totalDepositsReported === null) return []
    const sumCents = credits
      .filter((c) => c.statementId === s.id)
      .reduce((total, c) => total + Math.round(c.amount * 100), 0)
    const extracted = sumCents / 100
    if (Math.abs(extracted - s.totalDepositsReported) <= tolerance) return []
    return [{
      kind: 'totals_mismatch',
      accountId: s.accountId,
      applicantId: s.applicantId,
      statementId: s.id,
      message: `Account ${s.accountId}: extracted deposits ${extracted.toFixed(2)} do not match statement total ${s.totalDepositsReported.toFixed(2)}`,
    }]
  })
}

const overlapsWindow = (s: Statement, window: Interval): boolean =>
  toDay(s.periodEnd) >= window.start && toDay(s.periodStart) <= window.end

export function checkMissingStatements(months: string[], applicants: Applicant[], statements: Statement[]): CoverageWarning[] {
  const range = monthsRange(months)
  const window = { start: toDay(range.start), end: toDay(range.end) }
  return applicants
    .filter((a) => a.isIncomeProducing && !statements.some((s) => s.applicantId === a.id && overlapsWindow(s, window)))
    .map<CoverageWarning>((a) => ({
      kind: 'no_statements',
      accountId: '',
      applicantId: a.id,
      message: `${a.name}: no statements were provided`,
    }))
}

const HOLDER_SEPARATOR = /,|&|\band\b|\//i

const holdsAccount = (applicantName: string, holder: string): boolean =>
  holder.split(HOLDER_SEPARATOR).some((part) => namesMatch(applicantName, part) || namesMatchPartially(applicantName, part))

/**
 * A misspelled applicant name makes every payroll line unrecognisable. Warn when none of the
 * applicant's statements is held by someone with a matching name.
 */
export function checkHolderNames(applicants: Applicant[], statements: Statement[]): CoverageWarning[] {
  return applicants.flatMap<CoverageWarning>((applicant) => {
    const holders = statements
      .filter((s) => s.applicantId === applicant.id && s.accountHolder)
      .map((s) => s.accountHolder as string)
    if (!applicant.isIncomeProducing || holders.length === 0) return []
    if (holders.some((holder) => holdsAccount(applicant.name, holder))) return []
    return [{
      kind: 'name_mismatch',
      accountId: '',
      applicantId: applicant.id,
      detail: holders[0],
      message: `${applicant.name}: the name does not match the account holder on the statements (${holders[0]})`,
    }]
  })
}

export function checkCoverage(
  months: string[],
  statements: Statement[],
  credits: Credit[],
  tolerance: number = DEFAULT_RULES.totalsTolerance,
): CoverageWarning[] {
  const range = monthsRange(months)
  const window = { start: toDay(range.start), end: toDay(range.end) }

  const byAccount = new Map<string, Statement[]>()
  for (const statement of statements) {
    byAccount.set(statement.accountId, [...(byAccount.get(statement.accountId) ?? []), statement])
  }

  const coverage = [...byAccount.entries()].flatMap(([accountId, group]) => accountWarnings(accountId, group, window))
  return [...coverage, ...totalsWarnings(statements, credits, window, tolerance)]
}
