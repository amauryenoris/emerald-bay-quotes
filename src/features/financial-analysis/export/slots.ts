/**
 * The worksheet has a fixed number of deposit cells per month. When there are more deposits,
 * the first ones go one per cell and the last cell holds the sum of the rest, so totals stay exact.
 */
export function slotAmounts(amounts: number[], slots: number): number[] {
  if (amounts.length <= slots) return amounts
  const head = amounts.slice(0, slots - 1)
  const restCents = amounts.slice(slots - 1).reduce((sum, amount) => sum + Math.round(amount * 100), 0)
  return [...head, restCents / 100]
}
