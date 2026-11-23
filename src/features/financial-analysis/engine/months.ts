const ANALYSIS_MONTH_COUNT = 6
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

function parseIsoDate(value: string): { year: number; month: number } {
  const match = ISO_DATE.exec(value)
  if (!match) throw new Error(`Invalid date: ${value}`)
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const parsed = new Date(Date.UTC(year, month - 1, day))
  if (parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) {
    throw new Error(`Invalid date: ${value}`)
  }
  return { year, month }
}

const pad = (n: number): string => String(n).padStart(2, '0')

/** The six full calendar months before the application date, newest first. */
export function analysisMonths(applicationDate: string): string[] {
  const { year, month } = parseIsoDate(applicationDate)
  return monthsEndingAt(shiftMonth(`${year}-${pad(month)}`, -1))
}

export function shiftMonth(month: string, delta: number): string {
  const [year, number] = month.split('-').map(Number)
  const index = year * 12 + (number - 1) + delta
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`
}

/** The six months ending at the chosen month, newest first. */
export function monthsEndingAt(lastMonth: string): string[] {
  return Array.from({ length: ANALYSIS_MONTH_COUNT }, (_, i) => shiftMonth(lastMonth, -i))
}

/** First and last calendar day covered by a list of YYYY-MM months. */
export function monthsRange(months: string[]): { start: string; end: string } {
  const sorted = [...months].sort()
  const first = sorted[0]
  const last = sorted[sorted.length - 1]
  const [lastYear, lastMonth] = last.split('-').map(Number)
  const lastDay = new Date(Date.UTC(lastYear, lastMonth, 0)).getUTCDate()
  return { start: `${first}-01`, end: `${last}-${pad(lastDay)}` }
}
