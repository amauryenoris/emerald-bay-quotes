const USD = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

export const formatMoney = (amount: number): string => USD.format(amount)

export function fill(template: string, params: Record<string, string | number>): string {
  return Object.entries(params).reduce((text, [key, value]) => text.split(`{${key}}`).join(String(value)), template)
}

/** "Bank of America-2161" -> "Bank of America ...2161" */
export function accountLabel(accountId: string): string {
  const split = accountId.lastIndexOf('-')
  return split < 0 ? accountId : `${accountId.slice(0, split)} ...${accountId.slice(split + 1)}`
}

export function monthLabel(month: string, language: 'en' | 'es'): string {
  const [year, number] = month.split('-').map(Number)
  const label = new Date(Date.UTC(year, number - 1, 1)).toLocaleDateString(language === 'es' ? 'es-US' : 'en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function dateLabel(isoDate: string): string {
  const [year, month, day] = isoDate.split('-')
  return `${month}/${day}/${year}`
}
