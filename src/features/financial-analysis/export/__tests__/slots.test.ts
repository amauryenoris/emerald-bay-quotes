import { describe, it, expect } from 'vitest'
import { slotAmounts } from '../slots'

describe('slotAmounts', () => {
  it('returns the amounts untouched when they fit in the slots', () => {
    expect(slotAmounts([100, 200, 300], 7)).toEqual([100, 200, 300])
    expect(slotAmounts([1, 2, 3, 4, 5, 6, 7], 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it('puts the sum of the rest in the last slot when there are too many deposits', () => {
    expect(slotAmounts([1, 1, 1, 1, 1, 1, 0.1, 0.2, 0.3], 7)).toEqual([1, 1, 1, 1, 1, 1, 0.6])
  })

  it('keeps the grand total unchanged', () => {
    const amounts = [910.13, 1650, 1700, 1500, 40, 44, 214, 3000]
    const total = (list: number[]) => Math.round(list.reduce((a, b) => a + b * 100, 0))
    expect(total(slotAmounts(amounts, 7))).toBe(total(amounts))
  })

  it('returns an empty list for no deposits', () => {
    expect(slotAmounts([], 7)).toEqual([])
  })
})
