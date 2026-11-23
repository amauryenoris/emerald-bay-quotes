import { describe, it, expect } from 'vitest'
import { dedupeStatements } from '../intake'
import type { ExtractedStatement } from '../../api/fromExtraction'

const credit = (amount: number) => ({ date: '2026-09-15', description: 'PAYROLL', amount, counterparty: null, category: 'payroll' as const })
const statement = (credits: number[], reported: number): ExtractedStatement => ({
  bank: 'Bank of America', account_holder: 'X', account_last4: '6324', account_type: 'checking',
  period_start: '2026-09-10', period_end: '2026-10-08', beginning_balance: 0, ending_balance: 0,
  total_deposits_reported: reported, credits: credits.map(credit),
})

describe('dedupeStatements keeps the best copy of a repeated statement', () => {
  const summaryOnly = { file: 'summary.pdf', statement: statement([], 100) }
  const complete = { file: 'complete.pdf', statement: statement([60, 40], 100) }

  it('prefers the copy that reconciles even when it arrives second', () => {
    const { unique, duplicates } = dedupeStatements([summaryOnly, complete])
    expect(unique.map((u) => u.file)).toEqual(['complete.pdf'])
    expect(duplicates).toEqual([{ file: 'summary.pdf', duplicateOf: 'complete.pdf' }])
  })

  it('keeps the first copy when it is already the best', () => {
    const { unique, duplicates } = dedupeStatements([complete, summaryOnly])
    expect(unique.map((u) => u.file)).toEqual(['complete.pdf'])
    expect(duplicates).toEqual([{ file: 'summary.pdf', duplicateOf: 'complete.pdf' }])
  })

  it('when neither reconciles, keeps the one with more deposits', () => {
    const few = { file: 'few.pdf', statement: statement([10], 100) }
    const many = { file: 'many.pdf', statement: statement([10, 20, 30], 100) }
    expect(dedupeStatements([few, many]).unique.map((u) => u.file)).toEqual(['many.pdf'])
  })

  it('keeps the position of the statement in the list', () => {
    const other = { file: 'other.pdf', statement: { ...statement([5], 5), period_start: '2026-08-11', period_end: '2026-09-09' } }
    expect(dedupeStatements([summaryOnly, other, complete]).unique.map((u) => u.file)).toEqual(['complete.pdf', 'other.pdf'])
  })
})
