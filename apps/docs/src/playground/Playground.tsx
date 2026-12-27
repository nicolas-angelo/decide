'use client'

import CodeMirror from '@uiw/react-codemirror'
import { javascript } from '@codemirror/lang-javascript'
import { Group, Panel, Separator } from 'react-resizable-panels'
import {
  ArrowUpRight,
  BookOpen,
  Braces,
  Check,
  ChevronDown,
  Clock3,
  CodeXml,
  Copy,
  History,
  Layers3,
  Play,
  Plus,
  RotateCcw,
  Terminal,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { examples, runDecision } from './runner'
import s from './playground.module.css'

type Example = (typeof examples)[number]
type Result = Awaited<ReturnType<typeof runDecision>>
type Draft = Example & {
  id: number
  initial: Example
  output?: Result
  error?: string
}
const typescript = [javascript({ typescript: true })]
const json = [javascript()]
const setup = {
  foldGutter: false,
  highlightActiveLine: false,
  highlightActiveLineGutter: false,
}
const draft = (initial: Example, id: number): Draft => ({
  ...initial,
  initial,
  id,
})
const format = (value: unknown) =>
  JSON.stringify(value, null, 2) ?? 'undefined'

function CopyButton({ text }: { text: string }) {
  const [status, setStatus] = useState('Copy')
  return (
    <button
      title={status}
      aria-label={status}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setStatus('Copied')
        } catch {
          setStatus('Copy failed')
        }
        setTimeout(() => setStatus('Copy'), 1500)
      }}
    >
      {status === 'Copied' ? (
        <Check />
      ) : status === 'Copy failed' ? (
        'Failed'
      ) : (
        <Copy />
      )}
    </button>
  )
}

function Editor({
  value,
  change,
  input = false,
}: {
  value: string
  change: (value: string) => void
  input?: boolean
}) {
  return (
    <CodeMirror
      className={s.editor}
      value={value}
      onChange={change}
      aria-label={input ? 'JSON input' : 'Decision code'}
      extensions={input ? json : typescript}
      theme="dark"
      height="100%"
      basicSetup={setup}
    />
  )
}

export default function Playground() {
  const [tabs, setTabs] = useState<Draft[]>(() => [draft(examples[0]!, 1)])
  const [active, setActive] = useState(1)
  const [drawer, setDrawer] = useState<'Examples' | 'History' | null>(null)
  const [history, setHistory] = useState<Draft[]>([])
  const [raw, setRaw] = useState(false)
  const [running, setRunning] = useState(false)
  const [mobileResult, setMobileResult] = useState(false)
  const next = useRef(2)
  const started = useRef(false)
  const tab = tabs.find(t => t.id === active)!
  const { code, input, output, error } = tab
  const result = output && format(raw ? output : output.result)
  const probabilities = Object.entries(output?.probabilities ?? {}).sort(
    (a, b) => b[1] - a[1]
  )

  function update(fields: Partial<Draft>) {
    setTabs(all =>
      all.map(t =>
        t.id === active
          ? { ...t, output: undefined, error: undefined, ...fields }
          : t
      )
    )
  }
  function open(example: Example) {
    const id = next.current++
    setTabs(all => [
      ...all,
      draft(
        { name: example.name, code: example.code, input: example.input },
        id
      ),
    ])
    setActive(id)
    setDrawer(null)
    setMobileResult(false)
  }
  function close(id: number) {
    const rest = tabs.filter(t => t.id !== id)
    setTabs(rest)
    if (active === id) setActive(rest[rest.length - 1]!.id)
  }
  async function run(show = true) {
    if (running) return
    setRunning(true)
    if (show) setMobileResult(true)
    let response: Partial<Draft>
    try {
      response = {
        output: await runDecision(code, input),
        error: undefined,
      }
    } catch (err) {
      response = {
        error: err instanceof Error ? err.message : String(err),
        output: undefined,
      }
    }
    setTabs(all =>
      all.map(t =>
        t.id === active && t.code === code && t.input === input
          ? { ...t, ...response }
          : t
      )
    )
    setHistory(all => [{ ...tab, ...response }, ...all].slice(0, 20))
    setRunning(false)
  }
  useEffect(() => {
    if (!started.current) {
      started.current = true
      void run(false)
    }
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') setDrawer(null)
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        void run()
      }
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  })

  return (
    <main className={s.studio}>
      <header className={s.header}>
        <a className={s.logo} href="/" aria-label="Decide docs">
          <img src="/logo.svg" width={34} height={34} alt="" />
        </a>
        <strong>Decide</strong>
        <span className={s.slash}>/</span> Playground
        <span className={s.spacer} />
        <details className={s.model}>
          <summary>
            <i /> Mock model <ChevronDown />
          </summary>
          <div>
            Runs locally with keyword rules. Probabilities are simulated.
            No API key needed.
          </div>
        </details>
        <a className={s.docs} href="/" aria-label="Documentation">
          <BookOpen />
          <span>Docs</span>
          <ArrowUpRight />
        </a>
      </header>
      <aside className={s.rail}>
        <button
          aria-pressed={!drawer}
          onClick={() => {
            setDrawer(null)
            setMobileResult(false)
          }}
        >
          <CodeXml />
          Editor
        </button>
        <button
          aria-pressed={drawer === 'Examples'}
          onClick={() =>
            setDrawer(drawer === 'Examples' ? null : 'Examples')
          }
        >
          <Layers3 />
          Examples
        </button>
        <button
          aria-pressed={drawer === 'History'}
          onClick={() =>
            setDrawer(drawer === 'History' ? null : 'History')
          }
        >
          <History />
          History
        </button>
      </aside>
      {drawer && (
        <section className={s.drawer}>
          <div className={s.toolbar}>
            {drawer}
            <span className={s.spacer} />
            <button aria-label="Close" onClick={() => setDrawer(null)}>
              <X />
            </button>
          </div>
          {drawer === 'History' && !history.length && (
            <p>Run a decision to see it here.</p>
          )}
          {(drawer === 'Examples' ? examples : history).map((item, i) => (
            <button key={i} onClick={() => open(item)}>
              {drawer === 'Examples' ? <Braces /> : <Clock3 />}
              <span>
                {item.name}
                {drawer === 'History' && <small>{item.input}</small>}
              </span>
            </button>
          ))}
        </section>
      )}
      <div className={s.tabs}>
        <div className={s.tabScroll}>
          {tabs.map(t => (
            <div key={t.id} data-active={active === t.id}>
              <button
                onClick={() => {
                  setActive(t.id)
                  setMobileResult(false)
                  setDrawer(null)
                }}
              >
                <Braces />
                {t.name}
              </button>
              {tabs.length > 1 && (
                <button
                  aria-label={'Close ' + t.name}
                  onClick={() => close(t.id)}
                >
                  <X />
                </button>
              )}
            </div>
          ))}
        </div>
        <button
          aria-label="New decision"
          title="New decision"
          onClick={() =>
            open({
              name: 'Untitled',
              code: 'await decision.is("Requests a refund", input)',
              input: '"Please refund my order."',
            })
          }
        >
          <Plus />
        </button>
        <button
          className={s.mobile}
          onClick={() => setMobileResult(!mobileResult)}
        >
          {mobileResult ? 'Editor' : 'Result'}
        </button>
      </div>
      <div className={s.workbench} data-result={mobileResult}>
        <Group orientation="horizontal">
          <Panel className={s.left} defaultSize="60%" minSize="35%">
            <Group orientation="vertical" className={s.inset}>
              <Panel defaultSize="66%" minSize="25%">
                <section className={s.pane}>
                  <div className={s.toolbar}>
                    <CodeXml />
                    Decision
                    <span className={s.spacer} />
                    <button
                      aria-label="Reset example"
                      title="Reset example"
                      onClick={() => update(tab.initial)}
                    >
                      <RotateCcw />
                    </button>
                    <CopyButton text={code} />
                    <button
                      className={s.run}
                      disabled={running}
                      onClick={() => void run()}
                      title="Run (Ctrl/⌘ + Enter)"
                    >
                      <Play fill="currentColor" />
                      {running ? 'Running' : 'Run'}
                      <kbd>⌘ ↵</kbd>
                    </button>
                  </div>
                  <Editor
                    key={active}
                    value={code}
                    change={code => update({ code })}
                  />
                </section>
              </Panel>
              <Separator className={s.rowHandle} />
              <Panel minSize="18%">
                <section className={s.pane}>
                  <div className={s.toolbar}>
                    <Braces />
                    Input
                    <span className={s.spacer} />
                    <small>JSON</small>
                    <CopyButton text={input} />
                  </div>
                  <Editor
                    key={active}
                    value={input}
                    input
                    change={input => update({ input })}
                  />
                </section>
              </Panel>
            </Group>
          </Panel>
          <Separator className={s.colHandle} />
          <Panel className={s.right} minSize="22%">
            <section className={s.response} aria-live="polite">
              <div className={s.toolbar}>
                <button aria-pressed={!raw} onClick={() => setRaw(false)}>
                  Result
                </button>
                <button aria-pressed={raw} onClick={() => setRaw(true)}>
                  Raw
                </button>
                <span className={s.spacer} />
                {(result || error) && (
                  <CopyButton text={result ?? error!} />
                )}
              </div>
              {error ? (
                <pre className={s.error}>{error}</pre>
              ) : output ? (
                <>
                  <pre>{result}</pre>
                  {!raw && probabilities.length > 0 && (
                    <div className={s.distribution}>
                      <h2>Probabilities</h2>
                      {probabilities.map(([key, p], i) => (
                        <div key={key} className={s.probability}>
                          <span>{key}</span>
                          <span>{Number((100 * p).toFixed(2))}%</span>
                          <div>
                            <i
                              style={{
                                width: 100 * p + '%',
                                background:
                                  i === 0 ? 'var(--accent)' : undefined,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <footer>
                    <Check />
                    {output.requests} mock request
                    {output.requests === 1 ? '' : 's'}
                    <Clock3 />
                    {Math.round(output.duration)} ms
                  </footer>
                </>
              ) : (
                <div className={s.empty}>
                  <Terminal />
                  Run your decision to see the result.
                </div>
              )}
            </section>
          </Panel>
        </Group>
      </div>
    </main>
  )
}
