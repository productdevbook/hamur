import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const FRAMEWORKS = ['react', 'vue', 'svelte', 'angular', 'solid', 'web'] as const
export type Framework = (typeof FRAMEWORKS)[number]

export interface DocsData {
  docsDir: string
  contentDir: string
}

export interface IndexRow {
  id: string
  component: string
  parts: number
  props: number
  ported: string[]
  notPorted: string[]
  web: boolean
  openParity: number
  openUpstream: number
  issues: unknown[]
}

type Json = Record<string, any>

export function resolveData(from: string = dirname(fileURLToPath(import.meta.url))): DocsData {
  const override = process.env.HAMUR_MCP_DATA
  const roots = [
    override && resolve(override),
    join(from, 'data'),
    join(dirname(from), 'data'),
  ].filter((root): root is string => Boolean(root))
  for (const root of roots) {
    if (existsSync(join(root, 'docs', 'index.json'))) {
      return { docsDir: join(root, 'docs'), contentDir: join(root, 'content') }
    }
  }
  const repo = resolve(from, '../../..')
  return {
    docsDir: join(repo, 'scripts/ui/reports/docs'),
    contentDir: join(repo, 'apps/ui-showcase/src/content'),
  }
}

function readJson(file: string): Json {
  return JSON.parse(readFileSync(file, 'utf8')) as Json
}

function readText(file: string): string | null {
  return existsSync(file) ? readFileSync(file, 'utf8') : null
}

export function listComponents(data: DocsData): IndexRow[] {
  return readJson(join(data.docsDir, 'index.json')).components as IndexRow[]
}

function pick(map: Json | undefined, framework: Framework) {
  return map?.[framework] ?? null
}

export interface ComponentPage {
  id: string
  framework: Framework
  page: string | null
  frameworkPage: string | null
  data: Json
}

export function getComponent(
  data: DocsData,
  id: string,
  framework: Framework,
): ComponentPage | null {
  const row = listComponents(data).find((entry) => entry.id === id)
  if (!row) return null
  const raw = readJson(join(data.docsDir, `${id}.json`))
  const prefix = `${framework}:`
  const narrowed: Json = {
    component: raw.component,
    origin: raw.origin,
    sources: raw.sources,
    framework: { name: framework, ...(pick(raw.frameworks, framework) ?? { status: 'react' }) },
    parts: (raw.parts as Json[]).map((part) => ({
      name: part.name,
      export: part.export,
      description: part.description,
      element: part.element,
      props: (part.props as Json[]).map((prop) => {
        const { frameworks, ...rest } = prop
        return { ...rest, channel: pick(frameworks, framework) }
      }),
      frameworkOnly: pick(part.frameworkOnly, framework) ?? [],
      dataAttributes: part.dataAttributes,
      cssVariables: part.cssVariables,
    })),
    otherExports: raw.otherExports,
    parity: (raw.parity as Json[]).filter((entry) => String(entry.id).startsWith(prefix)),
    upstream: raw.upstream,
  }
  return {
    id,
    framework,
    page: readText(join(data.contentDir, `${id}.md`)),
    frameworkPage: readText(join(data.contentDir, 'frameworks', `${framework}.md`)),
    data: narrowed,
  }
}
