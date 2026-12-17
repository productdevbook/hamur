/**
 * The `/ui` section's pages in the docs shell (10 · Docs): `DocsLayout` with the section's
 * remembered framework (`lib/ui-framework.ts`), the eyebrow and title every page starts with, and
 * the small pieces the pages share (a copyable command, a step's heading).
 */
import { Button } from '@hamur/ui-react/button'
import { Collapsible } from '@hamur/ui-react/collapsible'
import { useId, useState, type ReactNode } from 'react'
import type { FrameworkInfo } from '../../../ui-showcase/src/site'
import { named } from '../lib/live'
import { landsAt, langOf } from '../lib/ui-code'
import { useUiFramework } from '../lib/ui-framework'
import { DocsLayout, type RailLink, type TocItem } from './DocsLayout'
import { Code, PageToasts, useCopyText } from './LivePreview'
import { PageTitle } from './PageActions'
import '../lib/component-page.css'
import '../lib/ui-pages.css'

/** The section's pages, for the sidebar's UI group and the pages' previous and next. */
export const UI_GUIDES = [
  { href: '/ui/introduction', label: 'Introduction' },
  { href: '/ui/installation', label: 'Installation' },
  { href: '/ui/theming', label: 'Theming' },
  { href: '/ui/dark-mode', label: 'Dark mode' },
  { href: '/ui/cli', label: 'CLI' },
  { href: '/ui/themes', label: 'Themes' },
  { href: '/ui/create', label: 'Create' },
  { href: '/ui/components', label: 'Components' },
]

export function UiLayout({
  section,
  title,
  lead,
  toc,
  links,
  counterpart,
  actions,
  children,
}: {
  /** The eyebrow after "UI". */
  section: string
  /** This page in the docs (the headless component's page), for the section switch. */
  counterpart?: string | null
  title: string
  lead: ReactNode
  toc?: TocItem[]
  links?: RailLink[]
  /** The title row's actions (a component page's `PageActions`), in the page's framework. */
  actions?: (fw: FrameworkInfo) => ReactNode
  children: (fw: FrameworkInfo, setFramework: (id: string) => void) => ReactNode
}) {
  const [fw, setFramework] = useUiFramework()
  return (
    <PageToasts>
      <DocsLayout
        framework={fw}
        onFrameworkChange={setFramework}
        toc={toc}
        links={links}
        counterpart={counterpart}
      >
        <div className="cp-page ui-page" data-fw={fw.id}>
          <header className="cp-head">
            <p className="u-row u-eyebrow">
              <span>UI</span>
              <span aria-hidden="true">·</span>
              <span>{section}</span>
              <span aria-hidden="true">·</span>
              <span className="ds-dot" style={{ background: fw.color }} aria-hidden="true" />
              <b data-ui-framework={fw.id}>{fw.label}</b>
            </p>
            <PageTitle title={title}>{actions?.(fw)}</PageTitle>
            <p className="u-lead">{lead}</p>
          </header>
          {children(fw, setFramework)}
        </div>
      </DocsLayout>
    </PageToasts>
  )
}

export function UiSection({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="u-h2">
        {title}
      </h2>
      {children}
    </section>
  )
}

/** A command in the install box, with Copy. */
export function Command({ command, label = 'Command' }: { command: string; label?: string }) {
  const copy = useCopyText()
  return (
    <div className="u-row u-install ui-command" data-ui-command="">
      <code>{command}</code>
      <Button
        className="u-btn"
        data-variant="ghost"
        onClick={() => void copy(command, `${label} copied`)}
      >
        Copy
      </Button>
    </div>
  )
}

/** The CLI command for a framework: shadcn's, or shadcn-svelte's for a SvelteKit app. */
export function addCommand(
  fw: string,
  url: string,
  tools: { shadcn: string; shadcnSvelte: string },
) {
  return `npx ${fw === 'svelte' ? tools.shadcnSvelte : tools.shadcn} add ${url}`
}

/** One emitted file, clamped until opened, as the component pages clamp an example's code. */
export function EmittedFile({ fw, target, code }: { fw: string; target: string; code: string }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const shown = named(code)
  return (
    <div className="u-box ui-file" data-ui-file={target}>
      <div className="u-row cp-codehead">
        <span className="cp-filetab" data-current="">
          {landsAt(target, fw)}
        </span>
      </div>
      <Collapsible.Root open={open} onOpenChange={setOpen}>
        <div className="cp-clamp" data-expanded={open || undefined}>
          <Code code={shown} lang={langOf(target)} id={id} />
          {!open && <div aria-hidden="true" className="cp-fade" />}
        </div>
        <div className="u-row cp-clamp-foot">
          <Collapsible.Trigger className="u-btn" data-variant="ghost" aria-controls={id}>
            {open ? 'Hide code' : 'Show code'}
          </Collapsible.Trigger>
        </div>
      </Collapsible.Root>
    </div>
  )
}
