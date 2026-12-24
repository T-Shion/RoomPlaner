import type { Sample, Scenario } from './bridge.ts'

export interface Run {
  fcp: number | null
  ready: number | null
  rtt: number | null
  bytes: number
  transfer: number
  cached: number
  visible: boolean
  scenario?: Scenario
  sample?: Sample
  canvas?: string
}
export function summarize(values: number[], digits = 0) {
  if (!values.length) return '—'
  const v = [...values].sort((a,b) => a - b)
  const mid = Math.floor(v.length / 2)
  const median = v.length % 2 ? v[mid] : (v[mid] + v[mid - 1]) / 2
  return median.toFixed(digits) + ' (' + v[0].toFixed(digits) + '–' + v[v.length-1].toFixed(digits) + ')'
}

export function measured(inputReady: number, rtt: number, visible: boolean): Run {
  const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null
  // Frame callbacks can precede the browser's first visible content.
  const ready = fcp === null ? null : Math.max(inputReady, fcp)
  const entries = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
    .filter(e => e.name.startsWith(location.origin + '/')) as PerformanceResourceTiming[]
  return {
    ready, rtt, fcp, visible,
    bytes: entries.reduce((n, e) => n + (e.transferSize ? e.encodedBodySize : 0), 0),
    transfer: entries.reduce((n, e) => n + e.transferSize, 0),
    cached: entries.filter(e => !e.transferSize && e.encodedBodySize > 0).length
  }
}

// Only measurements are kept in this tab. Each pair gets a fresh resource URL.
const key = 'roomly.three.samples'
export function beginBatch(build: string) {
  sessionStorage.setItem(key, JSON.stringify({ build, runs: [] }))
  location.assign('/sample/' + crypto.randomUUID() + '/?n=0')
}

function batch(build: string) {
  const step = new URLSearchParams(location.search).get('n')
  if (!location.pathname.startsWith('/sample/') || step === null || !/^[0-5]$/.test(step)) return null
  const data = JSON.parse(sessionStorage.getItem(key) ?? 'null') as { build: string, runs: Run[] } | null
  if (!data || data.build !== build || data.runs.length !== Number(step)) return null
  return data
}

export function batchStep(build: string) {
  const data = batch(build)
  return data ? data.runs.length + 1 : 0
}

export function record(run: Run, build: string): { runs: Run[], next?: string } | null {
  const data = batch(build)
  if (!data) return null
  const n = data.runs.length
  data.runs.push(run)
  sessionStorage.setItem(key, JSON.stringify(data))
  if (!run.visible || n === 5) return { runs: data.runs }
  const path = n % 2 ? '/sample/' + crypto.randomUUID() + '/' : location.pathname
  return { runs: data.runs, next: path + '?n=' + (n + 1) }
}
