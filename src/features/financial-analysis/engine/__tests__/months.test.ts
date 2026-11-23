import { describe, it, expect } from 'vitest'
import { analysisMonths } from '../months'

describe('analysisMonths', () => {
  it('returns the 6 full calendar months before the application date, newest first', () => {
    expect(analysisMonths('2026-10-12')).toEqual([
      '2026-09', '2026-08', '2026-07', '2026-06', '2026-05', '2026-04',
    ])
  })

  it('crosses the year boundary', () => {
    expect(analysisMonths('2026-02-03')).toEqual([
      '2026-01', '2025-12', '2025-11', '2025-10', '2025-09', '2025-08',
    ])
  })

  it('rejects invalid dates', () => {
    expect(() => analysisMonths('not-a-date')).toThrow()
  })
})
