import type { Credit, DepositCategory, Statement } from '../types'

export interface ExtractedStatement {
  bank: string
  account_holder: string
  account_last4: string
  account_type: string
  period_start: string
  period_end: string
  beginning_balance: number
  ending_balance: number
  total_deposits_reported: number
  credits: Array<{
    date: string
    description: string
    amount: number
    counterparty: string | null
    category: DepositCategory
  }>
}

export interface EngineStatements {
  statements: Statement[]
  credits: Credit[]
}

export function toEngineStatements(extracted: ExtractedStatement[], applicantId: string): EngineStatements {
  const parts = extracted.map((e) => {
    const accountId = `${e.bank}-${e.account_last4}`
    const statementId = `${accountId}:${e.period_start}`
    const statement: Statement = {
      id: statementId,
      applicantId,
      accountId,
      bank: e.bank,
      last4: e.account_last4,
      periodStart: e.period_start,
      periodEnd: e.period_end,
      totalDepositsReported: e.total_deposits_reported,
      accountHolder: e.account_holder,
    }
    const credits = e.credits.map<Credit>((c, index) => ({
      id: `${statementId}:${index}`,
      statementId,
      date: c.date,
      description: c.description,
      amount: c.amount,
      counterparty: c.counterparty,
      category: c.category,
    }))
    return { statement, credits }
  })
  return { statements: parts.map((p) => p.statement), credits: parts.flatMap((p) => p.credits) }
}
