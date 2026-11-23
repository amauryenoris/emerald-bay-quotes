import 'dotenv/config'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { extractStatement, requireApiKey } from './extract.js'

const CONCURRENCY = 3

const [dirArg, ...filters] = process.argv.slice(2)
if (!dirArg) {
  console.error('Usage: npm run extract -- <pdf-folder> [name-filter ...]')
  process.exit(1)
}
requireApiKey()

const dir = path.resolve(dirArg)
const outDir = path.join(dir, 'extracted')

const all = (await readdir(dir)).filter((f) => f.toLowerCase().endsWith('.pdf')).sort()
const files = filters.length ? all.filter((f) => filters.some((term) => f.includes(term))) : all
await mkdir(outDir, { recursive: true })

interface Row { file: string; line: string }
const rows: Row[] = []

async function processFile(file: string): Promise<void> {
  try {
    const result = await extractStatement(await readFile(path.join(dir, file)))
    const s = result.statement
    await writeFile(path.join(outDir, `${path.parse(file).name}.json`), JSON.stringify(result, null, 2))
    const mark = result.reconciles ? 'OK ' : 'MISMATCH'
    rows.push({ file, line: `${mark} ${s.bank} ...${s.account_last4} ${s.period_start}..${s.period_end} credits=${s.credits.length} sum=${result.extractedTotal.toFixed(2)} reported=${s.total_deposits_reported.toFixed(2)} tokens=${result.usage.inputTokens}/${result.usage.outputTokens}` })
  } catch (error) {
    rows.push({ file, line: `FAILED ${error instanceof Error ? error.message : 'unknown error'}` })
  }
}

const queue = [...files]
await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
  for (let file = queue.shift(); file; file = queue.shift()) await processFile(file)
}))

for (const row of rows.sort((a, b) => a.file.localeCompare(b.file))) console.log(`${row.line}  <- ${row.file}`)
console.log(`\nSaved to ${outDir}`)
