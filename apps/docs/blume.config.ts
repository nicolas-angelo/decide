import { createRequire } from 'node:module'
import { decideCodeTheme } from './src/code-theme'
import { defineConfig } from 'blume'
import { vercel } from 'blume/deploy'

const site =
  process.env.SITE_URL ||
  (process.env.VERCEL
    ? undefined
    : `http://localhost:${process.env.PORT || 3000}`)

const resolve = createRequire(import.meta.url).resolve

function localFont(name: string, id: string) {
  return {
    name,
    variants: [
      {
        src: resolve(
          `@fontsource-variable/${id}/files/${id}-latin-wght-normal.woff2`
        ),
        weight: '100..900',
      },
    ],
  }
}

const geist = localFont('Geist', 'geist')

export default defineConfig({
  title: 'Decide',
  description:
    'A TypeScript library for expressing, composing and evaluating judgments with AI.',
  content: { root: 'content', pages: 'src/pages' },
  logo: { image: { light: '/logo.svg', alt: '' }, text: 'Decide AI' },
  github: { owner: 'nicolas-angelo', repo: 'decide', dir: 'apps/docs' },
  footer: {
    copyright: `© ${new Date().getFullYear()} Decide AI. MIT licensed.`,
    socials: { x: 'https://x.com/_nicolasangelo' },
  },
  export: true,
  // Accept directory URLs cached by static previews without a reverse 301.
  integrations: [
    {
      name: 'decide-playground-api',
      hooks: {
        'astro:config:setup': ({ injectRoute }) => {
          injectRoute({
            pattern: '/api/playground',
            entrypoint: resolve('./src/playground/api.ts'),
            prerender: false,
          })
        },
      },
    },
    {
      name: 'docs-dev-directory-urls',
      hooks: {
        'astro:server:setup': ({ server }) => {
          server.httpServer?.prependListener(
            'request',
            (req: import('node:http').IncomingMessage) => {
              if (
                req.url &&
                (req.method === 'GET' || req.method === 'HEAD')
              ) {
                req.url = req.url.replace(
                  /^([/][a-z0-9-]+)[/](?=[?]|$)/i,
                  '$1'
                )
              }
            }
          )
        },
      },
    },
  ],
  deployment: vercel(site ? { site } : {}),
  seo: { robots: true, sitemap: true },
  agents: {
    llmsTxt: true,
    agentReadability: true,
    webmcp: true,
    mcp: { enabled: true },
    catalog: {
      queries: {
        'mcp:decide': [
          'how do I install Decide',
          'search the Decide docs',
          'what does minProbability do',
        ],
        'skill:decide': [
          'classify messages with decide-ai',
          'validate input with a decision schema',
          'test a decision with a mock model',
        ],
      },
    },
  },
  markdown: {
    code: {
      wrap: true,
      theme: { dark: decideCodeTheme, light: decideCodeTheme },
    },
  },
  theme: {
    mode: 'dark',
    toggle: false,
    fonts: {
      body: geist,
      display: geist,
      mono: localFont('Geist Mono', 'geist-mono'),
    },
    accent: { light: '#4f46e5', dark: '#818cf8' },
    background: { dark: '#090909' },
  },
  navigation: {
    tabs: [
      { label: 'Docs', path: '/' },
      { label: 'Reference', path: '/reference' },
    ],
    actions: [
      { href: '/playground', label: 'Playground' },
      {
        href: 'https://github.com/nicolas-angelo/decide',
        label: 'GitHub',
      },
    ],
    sidebar: [
      {
        label: 'Reference',
        root: '/reference',
        items: [
          { label: 'Setup', items: ['/reference', '/reference/use'] },
          {
            label: 'Definitions',
            items: [
              '/reference/boolean',
              '/reference/options',
              '/reference/score',
              '/reference/schema',
              '/reference/configure',
            ],
          },
          {
            label: 'Control flow',
            items: [
              '/reference/is',
              '/reference/choose',
              '/reference/classify',
              '/reference/weigh',
              '/reference/branch',
            ],
          },
          {
            label: 'Evaluation',
            items: [
              '/reference/evaluate',
              '/reference/evaluate-detailed',
              '/reference/safe-evaluate',
            ],
          },
          {
            label: 'Collections',
            items: [
              '/reference/evaluate-all',
              '/reference/filter',
              '/reference/rank',
              '/reference/categorize',
              '/reference/triage',
            ],
          },
          {
            label: 'Validation',
            items: [
              '/reference/input',
              '/reference/checks',
              '/reference/validate',
              '/reference/transform',
              '/reference/enrich',
              '/reference/standard',
              '/reference/to-json-schema',
            ],
          },
          {
            label: 'Check modifiers',
            items: [
              '/reference/fields',
              '/reference/expect',
              '/reference/gte',
              '/reference/path',
            ],
          },
          {
            label: 'Handlers',
            items: [
              '/reference/handler',
              '/reference/define-branch-handler',
              '/reference/define-error-handler',
            ],
          },
          {
            label: 'Errors and testing',
            items: [
              '/reference/is-decisions-error',
              '/reference/is-instance',
              '/reference/mock-decision',
            ],
          },
        ],
      },
      {
        label: 'Get Started',
        items: ['/', '/quickstart', '/authentication', '/providers'],
      },
      {
        label: 'Concepts',
        items: [
          '/definitions',
          '/control-flow',
          '/collections',
          '/validation',
          '/probabilities',
          '/errors',
          '/runtime',
          '/testing',
          '/security',
        ],
      },
    ],
  },
})
