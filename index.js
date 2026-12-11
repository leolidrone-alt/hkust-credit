/** Host half: HKUST balance proxy and split usage aggregation (school HKD / DeepSeek CNY). */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

export const name = 'hkust-credit'
export const inject = ['webServer', 'credentials']

const BALANCE_URL = 'https://hkust.azure-api.net/hkust-genai/v1/balance'
const CREDENTIAL = 'HKUST_GENAI_API_KEY'
const WINDOW_DAYS = 30
const SCAN_CACHE_MS = 30000

/**
 * School gateway prices in HKD per 1M tokens: upstream list (USD) x 8.0,
 * the conversion the gateway was measured to apply.
 */
const SCHOOL_PRICES = {
  'gpt-4o': { input: 20, output: 80 },
  'gpt-4o-mini': { input: 1.2, output: 4.8 },
  'gpt-4.1-mini': { input: 3.2, output: 12.8 },
  'gpt-5-mini': { input: 2, output: 16 },
  'gpt-5-nano': { input: 0.4, output: 3.2 },
  'gemini-2.5-flash': { input: 2.4, output: 20 },
  'gemini-2.5-flash-lite': { input: 0.8, output: 3.2 },
  'gemini-3-flash-preview': { input: 2.4, output: 20 },
  'gemini-3.1-pro-preview': { input: 10, output: 80 },
  'gemini-3.6-flash': { input: 2.4, output: 20 },
  'gemini-3.7-flash': { input: 2.4, output: 20 },
  'gemini-3.8-flash': { input: 2.4, output: 20 },
  'deepseek/deepseek-v4-pro': { input: 4, output: 16 },
  'deepseek/deepseek-v4-flash': { input: 1, output: 4 },
}

/** DeepSeek platform prices in CNY per 1M tokens (edit to match your plan). */
const DEEPSEEK_PRICES = {
  'deepseek-flash': { input: 0.5, output: 2 },
  'deepseek-v4-flash': { input: 0.5, output: 2 },
  'deepseek-v4-flash-0731': { input: 0.5, output: 2 },
  'deepseek-v4-pro': { input: 2, output: 8 },
  'deepseek-v4-pro-0813': { input: 2, output: 8 },
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

async function readCredit(ctx) {
  let resolved
  try {
    resolved = await ctx.credentials.resolve(CREDENTIAL)
  } catch (error) {
    return json({ ok: false, error: 'credential store unavailable: ' + String(error) }, 500)
  }
  const key = resolved && resolved.value
  if (!key) return json({ ok: false, error: 'missing credential "' + CREDENTIAL + '"' }, 500)

  let response
  try {
    response = await fetch(BALANCE_URL, {
      headers: { accept: 'application/json', 'api-key': key },
      signal: AbortSignal.timeout(15000),
    })
  } catch (error) {
    return json({ ok: false, error: 'could not reach balance endpoint: ' + String(error) }, 502)
  }
  if (!response.ok) return json({ ok: false, error: 'balance endpoint answered ' + response.status }, 502)

  let data
  try {
    data = await response.json()
  } catch (error) {
    return json({ ok: false, error: 'balance endpoint did not answer JSON' }, 502)
  }
  const credit = typeof data?.credit === 'number' ? data.credit : Number(data?.credit)
  if (!Number.isFinite(credit)) return json({ ok: false, error: 'balance payload has no numeric credit' }, 502)
  return json({ ok: true, credit, currency: 'HKD', updatedAt: new Date().toISOString() })
}

const ZSTD_MAGIC = Buffer.from([0x28, 0xb5, 0x2f, 0xfd])

function readSessionEvents(file) {
  const buffer = fs.readFileSync(file)
  const events = []
  const frames = []
  let index = 0
  while (true) {
    const next = buffer.indexOf(ZSTD_MAGIC, index)
    if (next < 0) break
    frames.push(next)
    index = next + 4
  }
  frames.push(buffer.length)
  for (let i = 0; i < frames.length - 1; i++) {
    try {
      const text = zlib.zstdDecompressSync(buffer.subarray(frames[i], frames[i + 1])).toString('utf8')
      for (const line of text.split('\n')) {
        if (line.trim().length === 0) continue
        try { events.push(JSON.parse(line)) } catch { /* partial line */ }
      }
    } catch { /* frame not decodable */ }
  }
  return events
}

function collectSessionFiles(root, cutoff, out = []) {
  let entries
  try { entries = fs.readdirSync(root, { withFileTypes: true }) } catch { return out }
  for (const entry of entries) {
    const full = path.join(root, entry.name)
    if (entry.isDirectory()) collectSessionFiles(full, cutoff, out)
    else if (/^session\..*\.jsonl(\.zstd)?$/.test(entry.name)) {
      try { if (fs.statSync(full).mtimeMs >= cutoff) out.push(full) } catch { /* skip */ }
    }
  }
  return out
}

function costOf(row, prices) {
  const price = prices[row.model]
  if (price === undefined) return null
  const cacheRate = price.cacheRead ?? price.input * 0.1
  return (row.inputTokens * price.input + row.outputTokens * price.output + row.cacheReadTokens * cacheRate) / 1_000_000
}

function groupRows(models, prices) {
  const rows = [...models.values()].map(row => ({ ...row, cost: costOf(row, prices) }))
    .sort((a, b) => b.totalTokens - a.totalTokens)
  const total = rows.reduce((acc, row) => ({
    requests: acc.requests + row.requests,
    inputTokens: acc.inputTokens + row.inputTokens,
    outputTokens: acc.outputTokens + row.outputTokens,
    totalTokens: acc.totalTokens + row.totalTokens,
    cost: acc.cost + (row.cost === null ? 0 : row.cost),
    priced: acc.priced + (row.cost === null ? 0 : 1),
  }), { requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0, cost: 0, priced: 0 })
  return { rows, total }
}

let usageCache = { at: 0, value: null }

function collectUsage() {
  if (usageCache.value !== null && Date.now() - usageCache.at < SCAN_CACHE_MS) return usageCache.value
  const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
  const sessionsRoot = path.join(home, 'sessions')
  const cutoff = Date.now() - WINDOW_DAYS * 24 * 60 * 60 * 1000
  const files = collectSessionFiles(sessionsRoot, cutoff).slice(0, 2000)
  const schoolModels = new Map()
  const deepseekModels = new Map()
  for (const file of files) {
    let events
    try { events = readSessionEvents(file) } catch { continue }
    for (const event of events) {
      if (!event || event.type !== 'assistant/message') continue
      if (typeof event.time === 'number' && event.time < cutoff) continue
      const usage = event.data && event.data.usage
      const source = event.data && event.data.message && event.data.message.source
      if (!usage || !source || source.kind !== 'model') continue
      const model = String(source.model || 'unknown')
      const provider = String(source.provider || '')
      const target = provider.startsWith('deepseek') ? deepseekModels : schoolModels
      let row = target.get(model)
      if (row === undefined) {
        row = { model, provider, requests: 0, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, totalTokens: 0 }
        target.set(model, row)
      }
      row.requests += 1
      row.inputTokens += Number(usage.inputTokens) || 0
      row.outputTokens += Number(usage.outputTokens) || 0
      row.cacheReadTokens += Number(usage.cacheReadTokens) || 0
      row.totalTokens += Number(usage.totalTokens) || 0
    }
  }
  const school = groupRows(schoolModels, SCHOOL_PRICES)
  const deepseek = groupRows(deepseekModels, DEEPSEEK_PRICES)
  const value = {
    ok: true,
    windowDays: WINDOW_DAYS,
    generatedAt: new Date().toISOString(),
    school: { currency: 'HKD', unit: 'HKD / 1M tokens', ...school },
    deepseek: { currency: 'CNY', unit: 'CNY / 1M tokens', ...deepseek },
  }
  usageCache = { at: Date.now(), value }
  return value
}

/** Register the balance and usage routes. @param ctx - Host context. */
export function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/plugins/hkust-credit/balance',
    resource: () => readCredit(ctx),
  }))
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/plugins/hkust-credit/usage',
    resource: () => json(collectUsage()),
  }))
}
