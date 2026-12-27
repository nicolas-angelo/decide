import { createRequire } from 'node:module'
import { defineConfig } from 'blume'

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
  logo: { image: { light: '/logo.svg', alt: '' }, text: 'Decide' },
  github: { owner: 'nicolas-angelo', repo: 'decide', dir: 'apps/docs' },
  export: true,
  markdown: { code: { wrap: true } },
  theme: {
    fonts: {
      body: geist,
      display: geist,
      mono: localFont('Geist Mono', 'geist-mono'),
    },
    accent: { light: '#4f46e5', dark: '#a5b4fc' },
    background: { dark: '#0e1018' },
  },
  navigation: {
    actions: [
      { href: '/playground', label: 'Playground' },
      {
        href: 'https://github.com/nicolas-angelo/decide',
        label: 'GitHub',
      },
    ],
    sidebar: [
      { label: 'Get started', items: ['/', '/quickstart', '/providers'] },
      {
        label: 'Make decisions',
        items: [
          '/definitions',
          '/control-flow',
          '/collections',
          '/validation',
        ],
      },
      {
        label: 'Run in production',
        items: [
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
