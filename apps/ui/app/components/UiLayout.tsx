/**
 * The `/ui` section's pages: the shell with the section's remembered framework
 * (`lib/ui-framework.ts`), and the small pieces its pages share.
 */
import type { ReactNode } from 'react'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import type { FrameworkInfo } from '../../../ui-showcase/src/shared'
import { named } from '../lib/live'
import { landsAt, langOf, type ProofTools } from '../lib/ui-code'
import { useUiFramework } from '../lib/ui-framework'
import { CodeBlock } from './parts'
import { Shell, type RailLink } from './Shell'
import '../lib/ui-pages.css'

/** `children` give the page, a `Wall` and what is under it, in the section's framework. */
export function UiLayout({
  counterpart,
  framework,
  children,
}: {
  /** This page in the docs (the headless component's page), for the header's links. */
  counterpart?: string | null
  /** The framework the page's own address names. */
  framework?: string | null
  children: (fw: FrameworkInfo, setFramework: (id: string) => void) => ReactNode
}) {
  const [fw, setFramework] = useUiFramework(framework)
  return (
    <Shell area="styled" framework={[fw, setFramework]} counterpart={counterpart}>
      <div className="ui-page" data-fw={fw.id} data-ui-framework={fw.id}>
        {children(fw, setFramework)}
      </div>
    </Shell>
  )
}

export const UI_CRUMB = <a href="/ui">Styled layer</a>

/** The rail's links of a page whose source is `path` in the repository. */
export const uiLinks = (path: string): RailLink[] => [
  { href: `${GITHUB_URL}/blob/HEAD/${path}`, label: 'Edit this page' },
  { href: `${GITHUB_URL}/tree/HEAD/packages/ui`, label: 'View source' },
  { href: `${GITHUB_URL}/issues/new`, label: 'Report an issue' },
]

/** Where a framework's items are under `/r/`: SvelteKit installs shadcn-svelte's. */
export const registryDir = (fw: string) => (fw === 'svelte' ? 'shadcn-svelte' : fw)

/** The CLI command for a framework: shadcn's, or shadcn-svelte's for a SvelteKit app. */
export function addCommand(fw: string, url: string, tools: ProofTools) {
  return `npx ${fw === 'svelte' ? tools.shadcnSvelte : tools.shadcn} add ${url}`
}

/** The page before and after this one. */
export function UiPager({
  prev,
  next,
}: {
  prev?: { href: string; label: string }
  next?: { href: string; label: string }
}) {
  return (
    <nav aria-label="Styled component pages" className="u-pager">
      {prev && (
        <a href={prev.href} rel="prev">
          <span>Previous</span>
          {prev.label}
        </a>
      )}
      {next && (
        <a href={next.href} rel="next">
          <span>Next</span>
          {next.label}
        </a>
      )}
    </nav>
  )
}

/** A file the reader writes. */
export function FileBlock({ name, code, lang }: { name: string; code: string; lang: string }) {
  return (
    <div className="ui-file">
      <CodeBlock code={code} lang={lang} name={name} />
    </div>
  )
}

/** One emitted file of a registry item, where the CLI puts it. */
export function EmittedFile({ fw, target, code }: { fw: string; target: string; code: string }) {
  return (
    <div className="ui-file" data-ui-file={target}>
      <CodeBlock code={named(code)} lang={langOf(target)} name={landsAt(target, fw)} />
    </div>
  )
}
