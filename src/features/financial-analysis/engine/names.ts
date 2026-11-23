const COMPANY_SUFFIXES = new Set(['INC', 'LLC', 'CORP', 'CORPORATION', 'CO', 'LTD'])
const MIN_PREFIX_MATCH_LENGTH = 4

export function normalizeName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .split(' ')
    .filter((token) => token && !COMPANY_SUFFIXES.has(token))
    .join(' ')
}

const tokens = (value: string): string[] => normalizeName(value).split(' ').filter(Boolean)

function tokensEqual(a: string, b: string): boolean {
  if (a === b) return true
  if (Math.min(a.length, b.length) < MIN_PREFIX_MATCH_LENGTH) return false
  return a.startsWith(b) || b.startsWith(a)
}

/**
 * Banks often print a person without the middle name or second surname ("INDN:CEA MARIAM" for
 * "Mariam Daisy Cea Martin"). The given name plus at least one more word must appear: surnames alone
 * would confuse the applicant with relatives who share them.
 */
export function namesMatchPartially(listed: string, candidate: string): boolean {
  const wanted = tokens(listed).filter((token) => token.length > 1)
  if (wanted.length < 2) return namesMatch(listed, candidate)
  const available = tokens(candidate)
  const found = (token: string): boolean => available.some((other) => tokensEqual(token, other))
  return found(wanted[0]) && wanted.slice(1).some(found)
}

/** True when every meaningful token of `listed` appears in `candidate`, in any order. */
export function namesMatch(listed: string, candidate: string): boolean {
  const wanted = tokens(listed).filter((token) => token.length > 1)
  if (wanted.length === 0) return false
  const available = tokens(candidate)
  return wanted.every((token) => available.some((other) => tokensEqual(token, other)))
}
