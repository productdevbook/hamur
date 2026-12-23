/**
 * The `/ui` section's pages: the shell with the section's remembered framework
 * (`lib/ui-framework.ts`), and the small pieces its pages share.
 */
import { Collapsible } from '@hamur/ui-react/collapsible'
import { useId, useState, type ReactNode } from 'react'
import type { FrameworkInfo } from '../../../ui-showcase/src/site'
import { named } from '../lib/live'
import { landsAt, langOf } from '../lib/ui-code'
import { useUiFramework } from '../lib/ui-framework'
import { Code } from './Code'
import { Section, Wall } from './parts'
import { Article, Shell, type RailLink, type TocItem } from './Shell'
import '../lib/component-page.css'
import '../lib/ui-pages.css'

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
  /** Above the title. */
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
    <Shell area="styled" framework={[fw, setFramework]} counterpart={counterpart}>
      <div className="cp-page ui-page" data-fw={fw.id}>
        <div className="cp-head">
          <Wall
            crumb={
              <>
                <span>{section}</span>
                <b data-ui-framework={fw.id}>{fw.label}</b>
              </>
            }
            title={title}
            lead={lead}
            actions={actions?.(fw)}
          />
        </div>
        <Article toc={toc} links={links}>
          {children(fw, setFramework)}
        </Article>
      </div>
    </Shell>
  )
}

export const UiSection = Section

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
      <div className="u-codebar">
        <span className="u-codename">{landsAt(target, fw)}</span>
      </div>
      <Collapsible.Root open={open} onOpenChange={setOpen}>
        <div className="cp-clamp" data-expanded={open || undefined}>
          <Code code={shown} lang={langOf(target)} id={id} />
          {!open && <div aria-hidden="true" className="cp-fade" />}
        </div>
        <div className="cp-clamp-foot">
          <Collapsible.Trigger className="u-btn" data-variant="ghost" aria-controls={id}>
            {open ? 'Hide code' : 'Show code'}
          </Collapsible.Trigger>
        </div>
      </Collapsible.Root>
    </div>
  )
}
