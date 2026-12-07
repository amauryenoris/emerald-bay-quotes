import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
vi.mock('../../../../lib/supabase', () => ({ supabase: { auth: { getSession: () => getSession() } } }))

const never = () => new Promise<never>(() => undefined)
const file = { arrayBuffer: async () => new TextEncoder().encode('%PDF-1.4').buffer } as File
const signedIn = { data: { session: { access_token: 'token' } } }

async function loadClient() {
  vi.resetModules()
  return import('../client')
}

describe('analyzeStatement', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubEnv('VITE_FA_API_URL', '')
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('fails with a reason when the session never answers', async () => {
    getSession.mockImplementation(never)
    const { analyzeStatement } = await loadClient()

    const outcome = expect(analyzeStatement(file)).rejects.toThrow('Reload the page')
    await vi.advanceTimersByTimeAsync(15_000)
    await outcome
  })

  it('fails with a reason when the extraction never answers', async () => {
    getSession.mockResolvedValue(signedIn)
    vi.stubGlobal('fetch', (_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => init.signal?.addEventListener('abort', () => reject(new Error('aborted')))),
    )
    const { analyzeStatement } = await loadClient()

    const outcome = expect(analyzeStatement(file)).rejects.toThrow('took too long')
    await vi.advanceTimersByTimeAsync(180_000)
    await outcome
  })

  it('sends the session token to the Edge Function and returns the extraction', async () => {
    getSession.mockResolvedValue(signedIn)
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ reconciles: true }) })
    vi.stubGlobal('fetch', fetchMock)
    const { analyzeStatement } = await loadClient()

    await expect(analyzeStatement(file)).resolves.toEqual({ reconciles: true })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toContain('/functions/v1/analyze-statement')
    expect(init.headers.Authorization).toBe('Bearer token')
  })
})
