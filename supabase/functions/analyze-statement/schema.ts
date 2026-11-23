import { z } from 'npm:zod@4.6.7'

export const CATEGORIES = [
  'payroll',
  'ach_credit',
  'zelle_p2p',
  'cash_atm_deposit',
  'mobile_check_deposit',
  'branch_deposit',
  'internal_transfer',
  'wire',
  'cashback_reward',
  'interest',
  'refund_reversal',
  'other',
] as const

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const LAST4 = /^\d{4}$/

const creditShape = z.object({
  date: z.string().describe('Posting date, YYYY-MM-DD'),
  description: z.string().describe('Full original description text, single line'),
  amount: z.number().describe('Positive amount in dollars'),
  counterparty: z.string().nullable().describe('Name of the sender, normalized; null when there is none'),
  category: z.enum(CATEGORIES),
})

export const apiSchema = z.object({
  bank: z.string(),
  account_holder: z.string(),
  account_last4: z.string().describe('Last 4 digits only'),
  account_type: z.enum(['checking', 'savings', 'business_checking', 'other']),
  period_start: z.string().describe('YYYY-MM-DD'),
  period_end: z.string().describe('YYYY-MM-DD'),
  beginning_balance: z.number(),
  ending_balance: z.number(),
  total_deposits_reported: z.number().describe('The deposits/credits total printed by the bank'),
  credits: z.array(creditShape),
})

export const extractionSchema = apiSchema.superRefine((value, ctx) => {
  const issue = (message: string) => ctx.addIssue({ code: 'custom', message })
  if (!LAST4.test(value.account_last4)) issue('account_last4 must be exactly 4 digits')
  if (!ISO_DATE.test(value.period_start) || !ISO_DATE.test(value.period_end)) issue('period dates must be YYYY-MM-DD')
  else if (value.period_start > value.period_end) issue('period_start is after period_end')
  for (const credit of value.credits) {
    if (!ISO_DATE.test(credit.date)) issue(`credit date is not YYYY-MM-DD: ${credit.date}`)
    if (!(credit.amount > 0)) issue('credit amounts must be positive')
  }
})

export type Extraction = z.infer<typeof extractionSchema>

export function buildJsonSchema(): Record<string, unknown> {
  const schema = { ...(z.toJSONSchema(apiSchema) as Record<string, unknown>) }
  delete schema.$schema
  return schema
}
