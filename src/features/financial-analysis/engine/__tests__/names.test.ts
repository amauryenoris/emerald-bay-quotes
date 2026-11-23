import { describe, it, expect } from 'vitest'
import { normalizeName, namesMatch } from '../names'

describe('normalizeName', () => {
  it('uppercases, strips accents, punctuation and company suffixes', () => {
    expect(normalizeName('José  Pérez, Inc.')).toBe('JOSE PEREZ')
    expect(normalizeName('Lazaga Behavioral Services LLC')).toBe('LAZAGA BEHAVIORAL SERVICES')
  })
})

describe('namesMatch', () => {
  it('matches tokens in any order', () => {
    expect(namesMatch('Sheyla Lazaga Ravelo', 'Ravelo Sheyla Lazaga')).toBe(true)
  })

  it('ignores single-letter initials in the listed name', () => {
    expect(namesMatch('Carlos J. Gil Perez', 'Zelle from Carlos Gil Perez')).toBe(true)
  })

  it('does not match when a listed token is missing', () => {
    expect(namesMatch('Milagros Ravelo Perez', 'Sheyla Lazaga Ravelo')).toBe(false)
    expect(namesMatch('Chabely Lazaga', 'LAZAGA BEHAVIORAL SERV')).toBe(false)
  })

  it('matches abbreviated tokens by prefix (SERV vs SERVICES)', () => {
    expect(namesMatch('Lazaga Behavioral Services', 'INDN:LAZAGA BEHAVIORAL SERV CO ID')).toBe(true)
  })

  it('does not match short tokens by prefix', () => {
    expect(namesMatch('Gil', 'Gilberto Diaz')).toBe(false)
  })

  it('returns false for empty names', () => {
    expect(namesMatch('', 'anything')).toBe(false)
    expect(namesMatch('Inc', 'anything')).toBe(false)
  })
})
