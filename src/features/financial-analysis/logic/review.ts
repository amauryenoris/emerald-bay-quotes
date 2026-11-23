import type { Applicant, ClassifiedDeposit, DepositCategory, RuleCode } from '../types'
import { normalizeName } from '../engine/names'

export interface SourceReason {
  code: RuleCode
  param: string | null
  count: number
}

export interface SourceGroup {
  key: string
  label: string | null
  category: DepositCategory
  total: number
  count: number
  includedCount: number
  reasons: SourceReason[]
}

function addReason(reasons: SourceReason[], code: RuleCode, param: string | null): SourceReason[] {
  const found = reasons.find((r) => r.code === code && r.param === param)
  return found
    ? reasons.map((r) => (r === found ? { ...r, count: r.count + 1 } : r))
    : [...reasons, { code, param, count: 1 }]
}

export function groupSources(deposits: ClassifiedDeposit[], applicantId: string): SourceGroup[] {
  const groups = new Map<string, SourceGroup & { cents: number }>()
  for (const d of deposits) {
    if (d.applicantId !== applicantId) continue
    const normalized = d.counterparty ? normalizeName(d.counterparty) : ''
    const key = normalized || `category:${d.category}`
    const current = groups.get(key) ?? {
      key, label: normalized ? d.counterparty : null, category: d.category, total: 0, count: 0, includedCount: 0, cents: 0, reasons: [],
    }
    groups.set(key, {
      ...current,
      cents: current.cents + Math.round(d.amount * 100),
      count: current.count + 1,
      includedCount: current.includedCount + (d.included ? 1 : 0),
      reasons: addReason(current.reasons, d.ruleCode, d.ruleParam),
    })
  }
  return [...groups.values()]
    .map(({ cents, reasons, ...group }) => ({ ...group, reasons: [...reasons].sort((a, b) => b.count - a.count), total: cents / 100 }))
    .sort((a, b) => b.total - a.total)
}

export interface SourceDecisions {
  income: string[]
  notIncome: string[]
}
export type DecisionMap = Record<string, SourceDecisions>
export type SourceMark = 'income' | 'notIncome' | 'clear'

const sameName = (a: string, b: string): boolean => normalizeName(a) === normalizeName(b)
const without = (names: string[], name: string): string[] => names.filter((n) => !sameName(n, name))
const withName = (names: string[], name: string): string[] => [...without(names, name), name]

function mergeUnique(base: string[], extra: string[]): string[] {
  return extra.reduce((merged, name) => (merged.some((n) => sameName(n, name)) ? merged : [...merged, name]), base)
}

export function markSource(map: DecisionMap, applicantId: string, name: string, mark: SourceMark): DecisionMap {
  const current = map[applicantId] ?? { income: [], notIncome: [] }
  const income = mark === 'income' ? withName(current.income, name) : without(current.income, name)
  const notIncome = mark === 'notIncome' ? withName(current.notIncome, name) : without(current.notIncome, name)
  return { ...map, [applicantId]: { income, notIncome } }
}

export function applyDecisions(applicants: Applicant[], map: DecisionMap): Applicant[] {
  return applicants.map((applicant) => {
    const decisions = map[applicant.id]
    if (!decisions) return applicant
    return {
      ...applicant,
      otherIncome: mergeUnique(applicant.otherIncome, decisions.income),
      excludedSources: mergeUnique(applicant.excludedSources, decisions.notIncome),
    }
  })
}

export function setOverride(
  overrides: Record<string, boolean>,
  depositId: string,
  desired: boolean,
  baseIncluded: boolean,
): Record<string, boolean> {
  const rest = Object.fromEntries(Object.entries(overrides).filter(([id]) => id !== depositId))
  return desired === baseIncluded ? rest : { ...rest, [depositId]: desired }
}
