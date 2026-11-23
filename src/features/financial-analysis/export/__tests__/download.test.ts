import { describe, it, expect } from 'vitest'
import { exportFileName } from '../download'

describe('exportFileName', () => {
  it('uses the application number and the first applicant', () => {
    expect(exportFileName('10122026', ['Chabely Lazaga', 'Carlos Gil'])).toBe('Income-Verification-10122026-Chabely_Lazaga.xlsx')
  })

  it('removes accents and symbols that are unsafe in file names', () => {
    expect(exportFileName('', ['José / Pérez'])).toBe('Income-Verification-Jos_P_rez.xlsx')
  })

  it('still produces a valid name without data', () => {
    expect(exportFileName('', [])).toBe('Income-Verification.xlsx')
  })
})
