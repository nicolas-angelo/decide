'use client'
import { decideAutocomplete } from './completions'

import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { json as jsonLanguage } from '@codemirror/lang-json'
import { highlightTree, tagHighlighter, tags } from '@lezer/highlight'
import { Menu } from '@base-ui/react/menu'
import CodeMirror from '@uiw/react-codemirror'
import { javascript } from '@codemirror/lang-javascript'
import { Group, Panel, Separator } from 'react-resizable-panels'
import {
  FlaskConical,
  BookOpen,
  Braces,
  Check,
  ChevronDown,
  Clock3,
  CodeXml,
  Copy,
  Layers3,
  Play,
  Plus,
  RotateCcw,
  Terminal,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { examples, runDecision } from './runner'
import s from './playground.module.css'

type Example = (typeof examples)[number]
type Result = Awaited<ReturnType<typeof runDecision>> & {
  model: 'Gateway' | 'Mock'
}
type Team = { id: string; name: string }
const endpoint = '/api/playground'

type Draft = Example & {
  id: number
  initial: Example
  output?: Result
  error?: string
}
const syntax = syntaxHighlighting(
  HighlightStyle.define([
    { tag: tags.keyword, color: 'var(--syntax-keyword)' },
    {
      tag: tags.definitionKeyword,
      color: 'var(--syntax-variable-keyword)',
    },
    { tag: tags.string, color: 'var(--syntax-string)' },
    {
      tag: [tags.number, tags.bool, tags.null],
      color: 'var(--syntax-literal)',
    },
    { tag: tags.propertyName, color: 'var(--syntax-method)' },
    {
      tag: tags.definition(tags.propertyName),
      color: 'var(--syntax-property)',
    },
    { tag: tags.variableName, color: 'var(--syntax-literal)' },
    {
      tag: tags.definition(tags.variableName),
      color: 'var(--syntax-declaration)',
    },
    {
      tag: [
        tags.function(tags.propertyName),
        tags.function(tags.variableName),
      ],
      color: 'var(--syntax-method)',
    },
    { tag: tags.comment, color: 'var(--syntax-comment)' },
    { tag: tags.punctuation, color: 'var(--syntax-punctuation)' },
  ])
)
const typescript = [javascript({ typescript: true }), syntax]
const jsonParser = jsonLanguage()
const jsonColors = tagHighlighter([
  { tag: tags.propertyName, class: s.property },
  { tag: tags.string, class: s.string },
  { tag: [tags.number, tags.bool, tags.null], class: s.literal },
  { tag: tags.punctuation, class: s.punctuation },
])
const json = [jsonParser, syntaxHighlighting(jsonColors)]

function JsonOutput({ text }: { text: string }) {
  const tokens: React.ReactNode[] = []
  let cursor = 0
  highlightTree(
    jsonParser.language.parser.parse(text),
    jsonColors,
    (from, to, classes) => {
      if (cursor < from) tokens.push(text.slice(cursor, from))
      tokens.push(
        <span key={from} className={classes}>
          {text.slice(from, to)}
        </span>
      )
      cursor = to
    }
  )
  return (
    <pre>
      {tokens}
      {text.slice(cursor)}
    </pre>
  )
}
const setup = {
  autocompletion: false,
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
  variables = '{}',
  input = false,
}: {
  value: string
  change: (value: string) => void
  variables?: string
  input?: boolean
}) {
  const extensions = useMemo(
    () => (input ? json : [...typescript, decideAutocomplete(variables)]),
    [input, variables]
  )
  return (
    <CodeMirror
      className={s.editor}
      value={value}
      onChange={change}
      aria-label={input ? 'JSON input' : 'Decision code'}
      extensions={extensions}
      theme="none"
      height="100%"
      basicSetup={setup}
    />
  )
}

function VercelMark() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path fill="currentColor" d="M8 1 16 15H0Z" />
    </svg>
  )
}

const gatewayEnabled = false

export default function Playground() {
  const [tabs, setTabs] = useState<Draft[]>(() => [draft(examples[0]!, 1)])
  const [active, setActive] = useState(1)
  const [compact, setCompact] = useState(
    () => window.matchMedia('(max-width: 740px)').matches
  )
  useEffect(() => {
    const query = window.matchMedia('(max-width: 740px)')
    const sync = () => setCompact(query.matches)
    sync()
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])
  const [teams, setTeams] = useState<Team[]>([])
  const [team, setTeam] = useState('')
  const [gateway, setGateway] = useState(false)
  const [ready, setReady] = useState(!gatewayEnabled)
  const [configured, setConfigured] = useState(false)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    if (!gatewayEnabled) return
    const login = new URLSearchParams(location.search).get('login')
    if (login) {
      setNotice(
        login === 'permissions'
          ? 'Vercel did not grant team access.'
          : login === 'unavailable'
            ? 'Vercel login is not configured for this site.'
            : 'Vercel sign-in failed. Please try again.'
      )
      history.replaceState(null, '', '/playground')
    }
    const controller = new AbortController()
    fetch(endpoint, { signal: controller.signal })
      .then(async response => {
        const session = await response.json()
        if (controller.signal.aborted) return
        setConfigured(session.configured !== false)
        if (!response.ok) throw new Error()
        const teams: Team[] = session.teams
        setTeams(teams)
        if (teams.length) {
          setGateway(true)
          if (teams.length === 1) setTeam(teams[0]!.id)
        }
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setNotice('Could not load your Vercel session.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setReady(true)
      })
    return () => controller.abort()
  }, [])
  function disconnect() {
    setTeams([])
    setTeam('')
    setGateway(false)
  }
  async function logout() {
    try {
      const res = await fetch(endpoint + '?action=logout', {
        method: 'POST',
      })
      if (!res.ok) throw new Error()
      disconnect()
      setNotice('')
    } catch {
      setNotice('Could not sign out. Please try again.')
    }
  }
  const [raw, setRaw] = useState(false)
  const [running, setRunning] = useState(false)
  const [mobileResult, setMobileResult] = useState(false)
  const next = useRef(2)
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
    setMobileResult(false)
  }
  function close(id: number) {
    const rest = tabs.filter(t => t.id !== id)
    setTabs(rest)
    if (active === id) setActive(rest[rest.length - 1]!.id)
  }
  async function run() {
    if (running || !ready) return
    if (gateway && !team) {
      setNotice('Choose a Vercel team in the Gateway menu before running.')
      return
    }
    setRunning(true)
    setMobileResult(true)
    let response: Partial<Draft>
    try {
      let output: Result
      if (gateway) {
        const res = await fetch(endpoint + '?action=run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, input, team }),
        })
        if (res.status === 401) disconnect()
        const data = await res.json()
        if (!res.ok)
          throw new Error(data.error || 'Gateway request failed.')
        output = { ...data, model: 'Gateway' }
      } else
        output = { ...(await runDecision(code, input)), model: 'Mock' }
      response = {
        output,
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
    setRunning(false)
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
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
        <a className={s.logo} href="/" aria-label="Decide AI docs">
          <img src="/logo.svg" width={34} height={34} alt="" />
        </a>
        <strong>Decide AI</strong>
        <span className={s.slash}>/</span> Playground
        <span className={s.spacer} />
        <Menu.Root modal={false}>
          <Menu.Trigger
            className={s.model}
            disabled={running}
            aria-label="Select model"
          >
            {gateway ? <VercelMark /> : <FlaskConical />}{' '}
            {gateway ? 'AI Gateway' : 'Mock'} <ChevronDown />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner
              align="end"
              sideOffset={6}
              className={s.positioner}
            >
              <Menu.Popup className={s.popup + ' ' + s.modelMenu}>
                <Menu.Group>
                  <Menu.GroupLabel className={s.label}>
                    Model
                  </Menu.GroupLabel>
                  <Menu.Item
                    className={s.item}
                    onClick={() => {
                      setGateway(false)
                      setNotice('')
                    }}
                  >
                    <FlaskConical />
                    <span>
                      Mock
                      <small>Test locally with simulated results.</small>
                    </span>
                    {!gateway && <Check />}
                  </Menu.Item>
                  <Menu.Item
                    disabled={!teams.length}
                    className={s.item}
                    onClick={() => setGateway(true)}
                  >
                    <VercelMark />
                    <span>
                      AI Gateway{' '}
                      {!gatewayEnabled && (
                        <span className={s.experimental}>Coming soon</span>
                      )}
                      <small>
                        {!gatewayEnabled || teams.length
                          ? 'Run decision models from your AI Gateway account.'
                          : 'Log in with Vercel to run decision models from your AI Gateway account.'}
                      </small>
                    </span>
                    {gateway && <Check />}
                  </Menu.Item>
                </Menu.Group>
                {teams.length > 0 && (
                  <>
                    <Menu.Separator className={s.separator} />
                    <Menu.Group>
                      <Menu.GroupLabel className={s.label}>
                        Billing team
                      </Menu.GroupLabel>
                      {teams.map(t => (
                        <Menu.Item
                          key={t.id}
                          className={s.item}
                          onClick={() => {
                            setTeam(t.id)
                            setGateway(true)
                            setNotice('')
                          }}
                        >
                          {t.name}
                          {team === t.id && <Check />}
                        </Menu.Item>
                      ))}
                    </Menu.Group>
                    <Menu.Separator className={s.separator} />
                    <Menu.Item className={s.item} onClick={logout}>
                      Sign out
                    </Menu.Item>
                  </>
                )}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
        {gatewayEnabled && !teams.length && (
          <button
            className={s.login}
            disabled={!ready}
            onClick={() => {
              if (!configured) {
                setNotice('Vercel login is not configured for this site.')
                return
              }
              location.assign(endpoint + '?action=login')
            }}
          >
            <VercelMark />
            Log in with Vercel
          </button>
        )}
        {notice && (
          <div role="alert" className={s.notice}>
            {notice}
            <button aria-label="Dismiss" onClick={() => setNotice('')}>
              <X />
            </button>
          </div>
        )}
        <a className={s.docs} href="/" aria-label="Documentation">
          <BookOpen />
          <span>Docs</span>
        </a>
      </header>
      <aside className={s.rail}>
        <button
          aria-pressed={!mobileResult || !compact}
          onClick={() => setMobileResult(false)}
        >
          <CodeXml /> Editor
        </button>
        <Menu.Root modal={false}>
          <Menu.Trigger>
            <Layers3 /> Examples
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner
              side={compact ? 'bottom' : 'right'}
              align={compact ? 'center' : 'start'}
              sideOffset={8}
              className={s.positioner}
            >
              <Menu.Popup className={s.popup}>
                <Menu.Group>
                  <Menu.GroupLabel className={s.label}>
                    Examples
                  </Menu.GroupLabel>
                  <Menu.Separator className={s.separator} />
                  {examples.map(item => (
                    <Menu.Item
                      key={item.name}
                      className={s.item}
                      onClick={() => open(item)}
                    >
                      <Braces />
                      <span>{item.name}</span>
                      {item.experimental && (
                        <small className={s.experimental}>
                          Experimental
                        </small>
                      )}
                    </Menu.Item>
                  ))}
                </Menu.Group>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </aside>
      <div className={s.tabs}>
        <div className={s.tabScroll}>
          {tabs.map(t => (
            <div key={t.id} data-active={active === t.id}>
              <button
                onClick={() => {
                  setActive(t.id)
                  setMobileResult(false)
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
              input: JSON.stringify(
                { input: 'Please refund my order.' },
                null,
                2
              ),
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
            <Group
              key={compact ? 'stacked' : 'wide'}
              orientation="vertical"
              className={s.inset}
            >
              <Panel minSize="25%">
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
                      disabled={running || !ready}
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
                    variables={input}
                    change={code => update({ code })}
                  />
                </section>
              </Panel>
              <Separator className={s.rowHandle} />
              <Panel
                defaultSize={compact ? 132 : '34%'}
                minSize={compact ? 80 : '18%'}
              >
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
                  <JsonOutput text={result ?? ''} />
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
                    {output.requests} {output.model} request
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
