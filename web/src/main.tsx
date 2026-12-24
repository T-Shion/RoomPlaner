import { useEffect, useRef, useState, version as reactVersion, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Bridge, type Message, type Sample, type View } from './bridge.ts'
import { batchStep, beginBatch, measured, record, summarize, type Run } from './metrics.ts'
import './style.css'

const paths = {
  room: 'M3 20V8L12 3L21 8V20H3ZM3 8L12 13L21 8M12 13V20',
  eye: 'M2 12Q12 -2 22 12Q12 26 2 12ZM15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12',
  chart: 'M3 17L8 12L12 15L21 5M14 5H21V12',
  restart: 'M4 5V11H10M4 11A8 8 0 1 1 6 18',
  mouse: 'M5 9A7 7 0 1 1 19 9V15A7 7 0 1 1 5 15ZM12 6V10',
  timer: 'M9 2H15M12 2V5M12 13L15 10M20 13A8 8 0 1 1 4 13A8 8 0 1 1 20 13',
  arrow: 'M4 12H20M14 6L20 12L14 18'
}

function Icon({ name }: { name: keyof typeof paths }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>
}

function Metric({ name, value, unit, hint }: { name: string, value?: string, unit: string, hint: string }) {
  return <div className="metric">
    <div>{name}<small>{hint}</small></div>
    <strong>{value ?? '—'} <span>{unit}</span></strong>
  </div>
}


function Report({ runs }: { runs: Run[] }) {
  const complete = runs.length === 6 && runs.every(r => r.visible && r.sample)
  const summary = (rows: Run[], metric: (r: Run) => number | null, digits = 0) => {
    const values = rows.map(metric)
    return values.every(n => n !== null) ? summarize(values, digits) : '—'
  }
  return <section className="report" aria-live="polite">
    <h2>計測結果</h2>
    <p>{complete ? '各3回の中央値（最小–最大）です。' : '計測を中断しました。タブを表示したまま再測定してください。'}</p>
    {complete && <>
      <table><thead><tr>
        <th>条件</th><th>初期表示 (ms)</th><th>操作可能 (ms)</th><th>通信往復 (ms)</th><th>転送量 (MB)</th><th>キャッシュ (件)</th>
      </tr></thead><tbody>{['初回', '再訪'].map((name, i) => {
        const rows = runs.filter((_, n) => n % 2 === i)
        return <tr key={name}><th>{name}</th>
          <td>{summary(rows, r => r.fcp)}</td><td>{summary(rows, r => r.ready)}</td>
          <td>{summary(rows, r => r.rtt, 2)}</td><td>{summary(rows, r => r.transfer / 1e6, 3)}</td>
          <td>{summary(rows, r => r.cached)}</td></tr>
      })}</tbody></table>
      <table><thead><tr><th>操作</th><th>フレームレート (FPS)</th><th>フレーム間隔 p95 (ms)</th></tr></thead>
        <tbody>{['drag', 'walk'].map(mode => {
          const rows = runs.filter(r => r.scenario === mode)
          return <tr key={mode}><th>{mode === 'drag' ? '家具の移動' : '歩行と見回し'}</th>
            <td>{summary(rows, r => r.sample!.fps, 1)}</td><td>{summary(rows, r => r.sample!.p95Ms, 1)}</td></tr>
        })}</tbody>
      </table>
    </>}
    <details><summary>各回のデータ</summary><pre>{JSON.stringify(runs, null, 2)}</pre></details>
  </section>
}

type Phase = 'loading' | 'ready' | 'unsupported' | 'failure'
const labels = { loading: '読み込み中', ready: 'Three.js 稼働中', unsupported: '環境を確認', failure: '読み込みエラー' }
const build = new URL(import.meta.url).pathname.split('/').at(-1)!
const waitPaint = () => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))

async function waitForFcp() {
  const deadline = performance.now() + 2500
  while (!performance.getEntriesByName('first-contentful-paint').length && performance.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 50))
  }
}

function App() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [phase, setPhase] = useState<Phase>('loading')
  const [revision, setRevision] = useState('')
  const [state, setState] = useState<Message>()
  const [run, setRun] = useState<Run>()
  const [batch, setBatch] = useState<Run[]>()
  const [step, setStep] = useState(() => batchStep(build))
  const [busy, setBusy] = useState(false)
  const [sampling, setSampling] = useState(false)
  const [sample, setSample] = useState<Sample & { view: View }>()
  const [rtt, setRtt] = useState<number>()
  const [note, setNote] = useState('')
  const [locked, setLocked] = useState(false)
  const [lockFailed, setLockFailed] = useState(false)
  const [size, setSize] = useState('')
  const completed = useRef<((sample?: Sample) => void) | null>(null)
  const [bridge] = useState(() => new Bridge(msg => {
    setState(msg)
    if (msg.type === 'Measured' || msg.type === 'Cancelled') {
      setSampling(false)
      const sample = msg.payload.sample
      if (sample) setSample({ ...sample, view: msg.payload.view })
      else setNote('計測を中断しました。')
      completed.current?.(sample)
      completed.current = null
    }
  }))
  const view = state?.payload.view ?? 'overview'
  const live = phase === 'ready'
  const disabled = !live || busy || sampling || step > 0

  useEffect(() => {
    const target = canvas.current!
    if (!matchMedia('(any-pointer: fine)').matches || !window.WebGL2RenderingContext) {
      setPhase('unsupported')
      return
    }
    let visible = !document.hidden
    let dispose: (() => void) | undefined
    let stopped = false
    const sizeLabel = () => target.width + ' × ' + target.height
    const observer = new ResizeObserver(() => setSize(sizeLabel()))
    const hidden = () => { if (document.hidden) visible = false }
    const onLock = () => {
      setLocked(document.pointerLockElement === target)
      setLockFailed(false)
    }
    const lockError = () => setLockFailed(true)
    const failed = () => {
      setPhase('failure')
      stopped = true
      dispose?.()
    }
    document.addEventListener('visibilitychange', hidden)
    document.addEventListener('pointerlockchange', onLock)
    document.addEventListener('pointerlockerror', lockError)
    target.addEventListener('webglcontextlost', failed)
    const timeout = window.setTimeout(failed, 30000)

    async function boot() {
      const engine = await import('./room/engine.ts')
      if (stopped) return
      setRevision(engine.REVISION)
      dispose = engine.mount(target, bridge)
      observer.observe(target)
      const ping = await bridge.send('GetState')
      setRtt(ping)
      window.clearTimeout(timeout)
      setPhase('ready')
      await waitPaint()
      const ready = performance.now()
      await waitForFcp()
      if (stopped) return
      const stats = measured(ready, ping, visible)
      stats.canvas = sizeLabel()
      setRun(stats)
      const n = batchStep(build)
      if (!n) return
      if (visible) {
        stats.scenario = n % 2 ? 'drag' : 'walk'
        const result = new Promise<Sample | undefined>(resolve => { completed.current = resolve })
        await bridge.send('Measure', { scenario: stats.scenario })
        stats.sample = await result
        stats.visible = visible && !!stats.sample
      }
      const group = record(stats, build)
      if (group?.next) location.replace(group.next)
      else {
        setStep(0)
        setBatch(group?.runs)
        requestAnimationFrame(() => document.querySelector('.report')?.scrollIntoView({ block: 'nearest' }))
      }
    }
    boot().catch(error => {
      window.clearTimeout(timeout)
      console.error(error)
      failed()
    })
    return () => {
      stopped = true
      dispose?.()
      observer.disconnect()
      window.clearTimeout(timeout)
      document.removeEventListener('visibilitychange', hidden)
      document.removeEventListener('pointerlockchange', onLock)
      document.removeEventListener('pointerlockerror', lockError)
      target.removeEventListener('webglcontextlost', failed)
    }
  }, [bridge])

  async function command(next?: View) {
    setBusy(true)
    setNote('')
    if (next) setLockFailed(false)
    try {
      setRtt(await (next ? bridge.send('SetView', { view: next }) : bridge.send('Measure')))
      if (!next) {
        setSample(undefined)
        setSampling(true)
      }
      canvas.current?.focus({ preventScroll: true })
    } catch (error) {
      if (error instanceof Error && error.message === 'Busy') setNote('操作を終えてから、もう一度お試しください。')
      else setPhase('failure')
    } finally {
      setBusy(false)
    }
  }

  let placeholder: ReactNode
  if (phase === 'unsupported') placeholder = <><h2>PCで開いてください</h2><p>マウスとキーボードを接続し、WebGL 2が使えるChromeかEdgeをご利用ください。</p></>
  else if (phase === 'loading') placeholder = <><h2>部屋を準備しています</h2><progress aria-label="3D読み込み中" /></>
  else placeholder = <>
    <h2>部屋の読み込みに失敗しました</h2>
    <p>WebGL 2とローカルサーバーの起動を確認してください。</p>
    <button className="refresh" onClick={() => location.assign('/')}><Icon name="restart"/>再読み込み</button>
  </>
  const selected = state?.payload
  return <>
    <header><div className="wrap">
      <span className="wordmark">roomly<span>.</span></span><span className="tag">技術検証</span>
      <span className={'status ' + phase}>{labels[phase]}</span>
    </div></header>
    <main className="wrap">
      <div className="heading"><h1>部屋の動作テスト</h1><p>48 m²　 /　 家具 30 点　 /　 窓 1 か所</p></div>
      <div className="workspace">
        <section className="scene">
          <div className="toolbar">
            <div className="tabs">
              <button disabled={disabled} aria-pressed={view === 'overview'} onClick={() => command('overview')}><Icon name="room"/>俯瞰</button>
              <button disabled={disabled} aria-pressed={view === 'fps'} onClick={() => command('fps')}><Icon name="eye"/>室内体験</button>
            </div>
            {live && <small aria-live="polite">{view === 'fps' ? '確認専用' : selected?.id
              ? selected.name + ' ' + selected.id + '　X ' + Math.round(selected.x * 100) + ' cm　Z ' + Math.round(selected.z * 100) + ' cm'
              : '家具を選択できます'}</small>}
          </div>
          <div className="stage">
            <canvas ref={canvas} aria-label="家具30点の3Dルーム" tabIndex={live ? 0 : -1} />
            {!live && <div className="placeholder"><div className="illustration" aria-hidden="true"/>{placeholder}</div>}
            {live && step > 0 && <span className="prompt">自動計測 {step} / 6　{step % 2 ? '家具の移動' : '歩行と見回し'}　・　Esc で中断</span>}
            {live && step === 0 && view === 'fps' && !locked && !lockFailed && !note && <span className="prompt">室内をクリックして歩行を開始</span>}
          </div>
          <div className="guide"><Icon name="mouse"/>{step ? '計測中はこのタブを表示したままお待ちください。' : note || (view === 'overview'
            ? '家具をドラッグして移動。壁に触れると止まります。'
            : lockFailed ? 'マウス固定が使えません。ドラッグで見回し、WASDで歩行、Escで俯瞰へ戻ります。'
            : 'W A S D で歩く　・　マウスで見回す　・　Esc で俯瞰へ戻る')}</div>
        </section>
        <aside>
          <h2><Icon name="chart"/>性能測定</h2>
          <Metric name="初期表示" hint="目標 2 秒以内" unit="秒" value={run?.fcp != null ? (run.fcp / 1000).toFixed(3) : undefined}/>
          <Metric name="3D 操作可能" hint="理想 5 秒以内・許容 10 秒" unit="秒" value={run?.ready != null ? (run.ready / 1000).toFixed(3) : undefined}/>
          <Metric name="総転送量" hint="目標 15 MB 以内" unit="MB" value={run && (run.transfer / 1e6).toFixed(3)}/>
          <Metric name="通信往復" hint="直近の操作" unit="ms" value={rtt === 0 ? '< 0.1' : rtt?.toFixed(2)}/>
          <Metric name="フレームレート" hint={sample ? (sample.view === 'fps' ? '室内' : '俯瞰') + '・p95 ' + sample.p95Ms.toFixed(1) + ' ms' : '目標 60・最低 30'} unit="FPS" value={sample?.fps.toFixed(1)}/>
          <div className="actions">
            <button className="primary" disabled={!run || disabled} onClick={() => beginBatch(build)}>
              {step ? '自動計測中　' + step + ' / 6' : '起動と操作を一括測定'}<Icon name="arrow"/></button>
            <button disabled={disabled} onClick={() => command()}><Icon name="timer"/>{sampling ? 'フレームレート測定中…' : '10秒間のFPSを測定'}</button>
          </div>
          <small className="notice">一括測定では初回と再訪を各3回測ります。約1分かかり、家具の位置はリセットされます。</small>
        </aside>
      </div>
      {batch && <Report runs={batch}/>}
      <details className="environment"><summary>計測環境と条件</summary>
        <p>{navigator.userAgent}</p>
        <p>画面 {screen.width} × {screen.height} CSS px・DPR {Number(devicePixelRatio.toFixed(2))}　/　3D描画 {size} px　/　ローカル配信・Brotli</p>
        <p>React {reactVersion}　/　Three.js r{revision}・WebGL 2・描画倍率 1</p>
        <p>操作可能は初期表示（FCP）と3D描画・状態取得後の画面更新がそろうまでの時間です。通信往復は同一タブ内のJSON処理時間で、0.00 msはタイマーの分解能未満です。転送量はHTTPヘッダーの推計を含みます。</p>
        <p>一括測定では組ごとに別URLを使い、各組の再訪時に同じファイルを参照します。毎回、起動計測後に10秒間の家具移動または歩行を自動で再現します。</p>
      </details>
    </main>
  </>
}

createRoot(document.getElementById('root')!).render(<App/>)
