import type { ExtractedStatement } from './fromExtraction'

const API_URL: string = import.meta.env.VITE_FA_API_URL ?? 'http://localhost:8787'
const BASE64_CHUNK = 0x8000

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

export async function analyzeStatement(file: File): Promise<StatementExtraction> {
  const response = await fetch(`${API_URL}/analyze-statement`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pdfBase64: await fileToBase64(file) }),
  })
  const body = (await response.json().catch(() => null)) as (StatementExtraction & { error?: string }) | null
  if (!response.ok || !body) throw new Error(body?.error ?? `Request failed (${response.status})`)
  return body
}
