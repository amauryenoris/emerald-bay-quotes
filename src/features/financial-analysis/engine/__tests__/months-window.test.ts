import { describe, it, expect } from 'vitest'
import { monthsEndingAt, shiftMonth } from '../months'
import { formatRatio } from '../index'

describe('shiftMonth', () => {
  it('moves forward and backward across years', () => {
    expect(shiftMonth('2026-10', -2)).toBe('2026-08')
    expect(shiftMonth('2026-01', -2)).toBe('2025-11')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
  })
})

describe('monthsEndingAt', () => {
  it('returns the six months ending at the chosen month, newest first', () => {
    expect(monthsEndingAt('2026-10')).toEqual(['2026-10', '2026-09', '2026-08', '2026-07', '2026-06', '2026-05'])
  })

  it('crosses the year boundary', () => {
    expect(monthsEndingAt('2026-02')).toEqual(['2026-02', '2026-01', '2025-12', '2025-11', '2025-10', '2025-09'])
  })
})

describe('formatRatio', () => {
  it('rounds to two decimals like the worksheet does', () => {
    expect(formatRatio(3.17696)).toBe('3.18')
    expect(formatRatio(3.1749)).toBe('3.17')
    expect(formatRatio(2.7334)).toBe('2.73')
  })

  it('never shows a ratio below the threshold as if it reached it', () => {
    expect(formatRatio(2.9961)).toBe('2.99')
    expect(formatRatio(2.9999)).toBe('2.99')
  })

  it('shows exactly the threshold and slightly above it normally', () => {
    expect(formatRatio(3)).toBe('3.00')
    expect(formatRatio(3.004)).toBe('3.00')
  })

  it('accepts another threshold', () => {
    expect(formatRatio(4.996, 5)).toBe('4.99')
  })
})
