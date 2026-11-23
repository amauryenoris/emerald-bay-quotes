import { describe, it, expect } from 'vitest'
import { dedupeStatements, formatApplicationNo, validateStatementFile } from '../intake'
import type { ExtractedStatement } from '../../api/fromExtraction'

const statement = (over: Partial<ExtractedStatement> = {}): ExtractedStatement => ({
  bank: 'Bank of America', account_holder: 'X', account_last4: '2161', account_type: 'checking',
  period_start: '2026-06-17', period_end: '2026-07-20', beginning_balance: 0, ending_balance: 0,
  total_deposits_reported: 0, credits: [], ...over,
})

describe('dedupeStatements', () => {
  it('keeps the first copy of the same account and period and reports the repeats', () => {
    const { unique, duplicates } = dedupeStatements([
      { file: 'a.pdf', statement: statement() },
      { file: 'a (1).pdf', statement: statement() },
      { file: 'b.pdf', statement: statement({ period_start: '2026-07-21', period_end: '2026-08-18' }) },
    ])
    expect(unique.map((u) => u.file)).toEqual(['a.pdf', 'b.pdf'])
    expect(duplicates).toEqual([{ file: 'a (1).pdf', duplicateOf: 'a.pdf' }])
  })

  it('treats different accounts with the same period as different statements', () => {
    const { unique } = dedupeStatements([
      { file: 'a.pdf', statement: statement() },
      { file: 'b.pdf', statement: statement({ account_last4: '8885' }) },
    ])
    expect(unique).toHaveLength(2)
  })
})

describe('formatApplicationNo', () => {
  it('formats the application date as MMDDYYYY', () => {
    expect(formatApplicationNo('2026-10-12')).toBe('10122026')
  })

  it('returns an empty string for an invalid date', () => {
    expect(formatApplicationNo('')).toBe('')
    expect(formatApplicationNo('12/10/2026')).toBe('')
  })
})

describe('validateStatementFile', () => {
  const file = (name: string, type: string, size: number) => ({ name, type, size })

  it('accepts a pdf under the size limit', () => {
    expect(validateStatementFile(file('a.pdf', 'application/pdf', 1000))).toBeNull()
  })

  it('accepts a pdf with an empty mime type when the extension is .pdf', () => {
    expect(validateStatementFile(file('A.PDF', '', 1000))).toBeNull()
  })

  it('rejects other file types', () => {
    expect(validateStatementFile(file('a.png', 'image/png', 1000))).toBe('not_pdf')
  })

  it('rejects files over 20 MB and empty files', () => {
    expect(validateStatementFile(file('a.pdf', 'application/pdf', 21 * 1024 * 1024))).toBe('too_large')
    expect(validateStatementFile(file('a.pdf', 'application/pdf', 0))).toBe('empty')
  })
})
