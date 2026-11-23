import type { ExtractedStatement } from '../api/fromExtraction'

export const MAX_PDF_BYTES = 20 * 1024 * 1024
export const MAX_FILES_PER_APPLICANT = 24

export interface ExtractedFile {
  file: string
  statement: ExtractedStatement
}

export interface DuplicateFile {
  file: string
  duplicateOf: string
}

const statementKey = (s: ExtractedStatement): string => `${s.bank}-${s.account_last4}:${s.period_start}:${s.period_end}`

const sumCents = (s: ExtractedStatement): number => s.credits.reduce((total, c) => total + Math.round(c.amount * 100), 0)
const reconciles = (s: ExtractedStatement): boolean => sumCents(s) === Math.round(s.total_deposits_reported * 100)

// A summary-only copy of a statement reads as zero deposits; it must never replace the complete one.
function isBetter(candidate: ExtractedStatement, current: ExtractedStatement): boolean {
  if (reconciles(candidate) !== reconciles(current)) return reconciles(candidate)
  return candidate.credits.length > current.credits.length
}

/** The same statement uploaded twice would count every deposit twice; keep the best copy. */
export function dedupeStatements(items: ExtractedFile[]): { unique: ExtractedFile[]; duplicates: DuplicateFile[] } {
  const unique: ExtractedFile[] = []
  const positions = new Map<string, number>()
  const duplicates: DuplicateFile[] = []
  for (const item of items) {
    const key = statementKey(item.statement)
    const position = positions.get(key)
    if (position === undefined) {
      positions.set(key, unique.length)
      unique.push(item)
    } else if (isBetter(item.statement, unique[position].statement)) {
      duplicates.push({ file: unique[position].file, duplicateOf: item.file })
      unique[position] = item
    } else {
      duplicates.push({ file: item.file, duplicateOf: unique[position].file })
    }
  }
  return { unique, duplicates }
}

export function formatApplicationNo(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate)
  return match ? `${match[2]}${match[3]}${match[1]}` : ''
}

export type FileProblem = 'not_pdf' | 'too_large' | 'empty'

export function validateStatementFile(file: { name: string; type: string; size: number }): FileProblem | null {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
  if (!isPdf) return 'not_pdf'
  if (file.size === 0) return 'empty'
  if (file.size > MAX_PDF_BYTES) return 'too_large'
  return null
}
