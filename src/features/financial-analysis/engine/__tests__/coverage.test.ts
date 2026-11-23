import { describe, it, expect } from 'vitest'
import { checkCoverage } from '../coverage'
import type { Credit, Statement } from '../../types'

const months = ['2026-09', '2026-08', '2026-07']

const stmt = (id: string, s: string, e: string, total: number | null = null, accountId = 'BOFA-1'): Statement => ({
  id, applicantId: 'a1', accountId, bank: 'BofA', last4: '1', periodStart: s, periodEnd: e, totalDepositsReported: total,
})

describe('checkCoverage', () => {
  it('reports no warnings for contiguous statements covering the window', () => {
    const w = checkCoverage(months, [stmt('1', '2026-07-01', '2026-08-15'), stmt('2', '2026-08-16', '2026-09-30')], [])
    expect(w).toEqual([])
  })

  it('reports a gap between statements', () => {
    const w = checkCoverage(months, [stmt('1', '2026-07-01', '2026-07-31'), stmt('2', '2026-09-01', '2026-09-30')], [])
    expect(w).toHaveLength(1)
    expect(w[0]).toMatchObject({ kind: 'gap', from: '2026-08-01', to: '2026-08-31' })
  })

  it('reports gaps at the edges of the window', () => {
    const w = checkCoverage(months, [stmt('1', '2026-07-10', '2026-09-20')], [])
    expect(w.map((x) => [x.from, x.to])).toEqual([['2026-07-01', '2026-07-09'], ['2026-09-21', '2026-09-30']])
  })

  it('flags statements fully outside the window as out of range and ignores them for gaps', () => {
    const w = checkCoverage(months, [stmt('old', '2026-01-07', '2026-02-06'), stmt('1', '2026-07-01', '2026-09-30')], [])
    expect(w).toHaveLength(1)
    expect(w[0]).toMatchObject({ kind: 'out_of_range', statementId: 'old' })
  })

  it('keeps accounts independent', () => {
    const w = checkCoverage(
      months,
      [stmt('1', '2026-07-01', '2026-09-30', null, 'A'), stmt('2', '2026-07-01', '2026-08-31', null, 'B')],
      [],
    )
    expect(w).toHaveLength(1)
    expect(w[0]).toMatchObject({ kind: 'gap', accountId: 'B', from: '2026-09-01', to: '2026-09-30' })
  })

  it('flags statements whose extracted credits do not match the reported total', () => {
    const credits: Credit[] = [
      { id: 'c', statementId: '1', date: '2026-08-01', description: '', amount: 100, counterparty: null, category: 'other' },
    ]
    const w = checkCoverage(months, [stmt('1', '2026-07-01', '2026-09-30', 150)], credits)
    expect(w).toHaveLength(1)
    expect(w[0]).toMatchObject({ kind: 'totals_mismatch', statementId: '1' })
  })

  it('accepts totals within tolerance', () => {
    const credits: Credit[] = [
      { id: 'c', statementId: '1', date: '2026-08-01', description: '', amount: 100.004, counterparty: null, category: 'other' },
    ]
    expect(checkCoverage(months, [stmt('1', '2026-07-01', '2026-09-30', 100)], credits)).toEqual([])
  })
})
