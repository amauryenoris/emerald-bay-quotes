import type { RulesConfig } from '../types'

export const DEFAULT_RULES: RulesConfig = {
  countCashRewards: false,
  maxDepositSlots: 7,
  p2pIn1099: 'include',
  wireIn1099: 'review',
  largeDepositRentMultiple: 2,
  approvalThreshold: 3,
  totalsTolerance: 0.01,
}
