import { supabase } from '../../../lib/supabase'
import type { ExtractedStatement } from './fromExtraction'

// Set VITE_FA_API_URL only to use the local dev server; otherwise the Supabase Edge Function is used.
const LOCAL_API_URL: string | undefined = import.meta.env.VITE_FA_API_URL
const EDGE_FUNCTION_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/analyze-statement`
const BASE64_CHUNK = 0x8000
const SESSION_TIMEOUT_MS = 15_000
const EXTRACTION_TIMEOUT_MS = 180_000
const SESSION_STUCK_MESSAGE = 'Your session did not respond. Reload the page and try again.'
const EXTRACTION_SLOW_MESSAGE = 'Reading this statement took too long. Try again.'

export interface StatementExtraction {
  statement: ExtractedStatement
  extractedTotal: number
  reconciles: boolean
}

async function fileToBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += BASE64_CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + BASE64_CHUNK))
  }
  return btoa(binary)
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

async function requestTarget(): Promise<{ url: string; headers: Record<string, string> }> {
  const headers = { 'Content-Type': 'application/json' }
  if (LOCAL_API_URL) return { url: `${LOCAL_API_URL}/analyze-statement`, headers }
  const { data } = await withTimeout(supabase.auth.getSession(), SESSION_TIMEOUT_MS, SESSION_STUCK_MESSAGE)
  const token = data.session?.access_token
  if (!token) throw new Error('Your session expired. Sign in again.')
  return { url: EDGE_FUNCTION_URL, headers: { ...headers, Authorization: `Bearer ${token}` } }
}

async function postStatement(url: string, init: RequestInit): Promise<StatementExtraction> {
  const response = await fetch(url, init)
  const body = (await response.json().catch(() => null)) as (StatementExtraction & { error?: string }) | null
  if (!response.ok || !body) throw new Error(body?.error ?? `Request failed (${response.status})`)
  return body
}

export async function analyzeStatement(file: File): Promise<StatementExtraction> {
  const { url, headers } = await requestTarget()
  const body = JSON.stringify({ pdfBase64: await fileToBase64(file) })
  const controller = new AbortController()
  const request = postStatement(url, { method: 'POST', headers, body, signal: controller.signal })
  return withTimeout(request, EXTRACTION_TIMEOUT_MS, EXTRACTION_SLOW_MESSAGE).finally(() => controller.abort())
}
