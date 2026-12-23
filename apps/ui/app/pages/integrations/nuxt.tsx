/**
 * `/integrations/nuxt`: the Nuxt module `@hamur/ui-nuxt`, how to install and configure it, and what
 * it promises for server rendering and the bundle.
 */
import { read, useData, useHead } from '@hamur/adapter-react'
import { getNuxt } from '#server'
import { GITHUB_URL } from '../../../../ui-showcase/src/layout'
import { Highlighted } from '../../components/Code'
import { useFrameworkParam } from '../../components/links'
import { PageActions } from '../../components/PageActions'
import { CodeBlock, Command, Section, TocCase, Wall } from '../../components/parts'
import { withFramework } from '../../components/Sections'
import { Article, Shell, type TocItem } from '../../components/Shell'
import { integrationPage } from '../../lib/integration-pages'
import { NUXT_CONFIG, NUXT_PREFIX, NUXT_USE } from '../../lib/integrations'
import { shownPageMarkdown } from '../../lib/page-markdown'

const PAGE = integrationPage('nuxt')

export const reads = { page: read(getNuxt) }

/** What the page shares when its link is posted (`app.tsx`). */
export const meta = { share: { title: PAGE.label, text: PAGE.text } }

const TOC: TocItem[] = [
  { id: 'install', label: 'Install' },
  { id: 'use', label: 'Use' },
  { id: 'options', label: 'Options' },
  { id: 'ssr', label: 'Server rendering' },
  { id: 'bundle', label: 'Bundle' },
  { id: 'starter', label: 'Starter' },
]

const SOURCE_URL = `${GITHUB_URL}/tree/main/packages/ui-nuxt`
const STARTER_URL = `${GITHUB_URL}/tree/main/apps/ui-nuxt-starter`

export default function Nuxt() {
  const { highlighted, kit } = useData(reads).page
  const [fw] = useFrameworkParam()
  useHead({ title: PAGE.label, meta: [{ name: 'description', content: PAGE.text }] })
  return (
    <Shell area="docs">
      <Wall
        crumb={<a href={withFramework('/integrations', fw.id)}>Integrations</a>}
        title="Nuxt, with no imports"
        lead={
          <>
            The Vue components in a Nuxt 4 app. <code>@hamur/ui-nuxt</code> registers each one, and
            the app’s bundle holds only the ones it uses.
          </>
        }
        actions={<PageActions markdown={shownPageMarkdown} github={SOURCE_URL} />}
      >
        <TocCase items={TOC} />
      </Wall>
      <Highlighted.Provider value={highlighted}>
        <Article
          toc={TOC}
          links={[
            { href: SOURCE_URL, label: 'Source on GitHub' },
            { href: `${GITHUB_URL}/issues/new`, label: 'Report an issue' },
          ]}
        >
          <Section id="install" title="Install">
            <Command command="npm install @hamur/ui-nuxt" label="Install command" />
            <p>
              Then list the module in <code>nuxt.config.ts</code>:
            </p>
            <CodeBlock code={NUXT_CONFIG} lang="typescript" name="nuxt.config.ts" />
            <p>
              <code>@hamur/ui-vue</code> installs with it; <code>nuxt</code> and{' '}
              <code>@nuxt/kit</code> <code>{kit}</code> are peer dependencies.
            </p>
          </Section>
          <Section id="use" title="Use">
            <p>
              Each part is a component named after its component and part: <code>Dialog.Root</code>{' '}
              is <code>&lt;DialogRoot&gt;</code>, <code>Switch.Thumb</code> is{' '}
              <code>&lt;SwitchThumb&gt;</code>, and a component with no parts keeps its name (
              <code>&lt;CheckboxGroup&gt;</code>, <code>&lt;Form&gt;</code>).
            </p>
            <CodeBlock code={NUXT_USE} lang="vue" name="app/pages/index.vue" />
            <p>
              The composables are auto-imported by their names, such as{' '}
              <code>useToastManager()</code>. The imports the component pages show,{' '}
              <code>import {'{ Dialog }'} from &apos;@hamur/ui-vue/dialog&apos;</code>, work beside
              them. A component or composable of the app with the same name wins over the
              module&apos;s, and so does the <code>useColorMode</code> of{' '}
              <code>@nuxtjs/color-mode</code> or VueUse: import ours from{' '}
              <code>@hamur/ui-vue/color-mode</code> there.
            </p>
          </Section>
          <Section id="options" title="Options">
            <p>
              <code>prefix</code> (default <code>&apos;&apos;</code>) goes before each
              component&apos;s name: with <code>&apos;H&apos;</code>, <code>DialogRoot</code> is{' '}
              <code>&lt;HDialogRoot&gt;</code>. The composables take no prefix.
            </p>
            <CodeBlock code={NUXT_PREFIX} lang="typescript" name="nuxt.config.ts" />
            <p>The components are headless and ship no CSS, so the module has no CSS option.</p>
          </Section>
          <Section id="ssr" title="Server rendering">
            <p>
              Every component renders on the server and hydrates with no mismatch, popups such as
              Dialog, Menu, Popover, Tooltip and Toast included: a popup&apos;s content renders once
              the page is in the browser, and the ids come from Vue&apos;s <code>useId</code>, the
              same on the server and in the browser. An app with <code>ssr: false</code> and one
              built with <code>nuxt generate</code> work the same way.
            </p>
          </Section>
          <Section id="bundle" title="Bundle">
            <p>
              Nuxt imports a component from the entry point that holds it, such as{' '}
              <code>@hamur/ui-vue/dialog</code>, and only when a template uses it. The other entry
              points stay out of the app&apos;s bundle.
            </p>
          </Section>
          <Section id="starter" title="Starter">
            <p>
              <a href={STARTER_URL}>apps/ui-nuxt-starter</a> is a Nuxt app with the module and a
              page with a Field, a Switch, a Tooltip and a Dialog. The repository builds it on every
              change to the components, and checks that its page hydrates with no warning, that its
              bundle holds those components and none it does not use, and that every Vue example of
              these docs hydrates in Nuxt.
            </p>
          </Section>
          <nav aria-label="Previous and next" className="u-pager">
            <a href={withFramework('/integrations/hamur-server', fw.id)} rel="prev">
              <span>Previous</span>
              Hamur Server
            </a>
            <a href={withFramework('/integrations', fw.id)} rel="next">
              <span>Next</span>
              All integrations
            </a>
          </nav>
        </Article>
      </Highlighted.Provider>
    </Shell>
  )
}
