/**
 * `/integrations`: every app the packages are written for. The reader presses theirs on the wall
 * (`#nuxt` opens the page on it) and reads what to install, what to write and what is not needed;
 * then the apps a script of the styled layer has built, and the tools.
 */
import { read, useData, useHead, useHydrated, useRoute, useRouter } from '@hamur/adapter-react'
import { Tabs } from '@hamur/ui-react/tabs'
import type { ReactNode } from 'react'
import { getIntegrations } from '#server'
import { frameworks } from '../../../../ui-showcase/src/shared'
import { Cap } from '../../components/Cap'
import { Highlighted } from '../../components/Code'
import { useFrameworkParam } from '../../components/links'
import { PageActions } from '../../components/PageActions'
import { Case, CodeBlock, Command, Section, Wall } from '../../components/parts'
import { ScrollBox } from '../../components/ScrollBox'
import { withFramework } from '../../components/Sections'
import { Shell } from '../../components/Shell'
import { integrationPage } from '../../lib/integration-pages'
import { installationHref, NUXT_CONFIG, NUXT_USE, viteApp } from '../../lib/integrations'
import { UI_ON } from '../../lib/nav'
import { shownPageMarkdown } from '../../lib/page-markdown'
import { isWeb, type DocsFramework } from '../../lib/web'
import '../../lib/docs-pages.css'

const PAGE = integrationPage('integrations')

export const reads = { page: read(getIntegrations) }

/** What the page shares when its link is posted (`app.tsx`). */
export const meta = { share: { title: 'Integrations', text: PAGE.text } }

const APPS = [
  { id: 'hamur-server', label: 'Hamur Server', big: true },
  { id: 'nuxt', label: 'Nuxt', big: true },
  { id: 'vite', label: 'Vite' },
  { id: 'sveltekit', label: 'SvelteKit' },
  { id: 'angular', label: 'Angular' },
  { id: 'solidstart', label: 'SolidStart', socket: true },
]

const list = new Intl.ListFormat('en-GB')

const install = (fw: string) => (
  <Command command={`npm install @hamur/ui-${fw}`} label="Install command" />
)

function WebNote({ fw }: { fw: DocsFramework }) {
  return (
    <p>
      These steps are for the five framework packages. In a plain page, <code>@hamur/ui-web</code>{' '}
      needs no integration: see{' '}
      <a href={withFramework('/handbook/quick-start', fw.id)}>Quick start</a>.
    </p>
  )
}

function Panel({
  id,
  label,
  install,
  not,
  styled,
  children,
}: {
  id: string
  label: string
  install: ReactNode
  /** What the reader may look for and does not need. */
  not: ReactNode[]
  styled: ReactNode
  /** The lines to write. */
  children: ReactNode
}) {
  return (
    <Tabs.Panel value={id} keepMounted className="dp-panel">
      <div className="u-prose">
        <h2 className="sr">{label}</h2>
        <h3>Install</h3>
        {install}
        <h3>Not needed</h3>
        <ul className="dp-not">
          {not.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
        {UI_ON && (
          <>
            <h3>Styled layer</h3>
            <p>{styled}</p>
          </>
        )}
      </div>
      <div className="u-prose">
        {children && <h3>Write</h3>}
        {children}
      </div>
    </Tabs.Panel>
  )
}

export default function Integrations() {
  const { code, highlighted, proof, reasons } = useData(reads).page
  useHead({ title: 'Integrations', meta: [{ name: 'description', content: PAGE.text }] })
  const framework = useFrameworkParam()
  const [fw] = framework
  const { hash } = useRoute()
  const { navigate } = useRouter()
  const hydrated = useHydrated()
  const asked = hydrated ? hash.replace(/^#/, '') : ''
  const app = APPS.find(({ id }) => id === asked) ?? APPS[0]
  const web = isWeb(fw)
  const lines = (id: string, path: string) => (
    <CodeBlock code={code[id].code} lang={code[id].lang} name={path} />
  )
  const vite = proof.find(({ name }) => name === 'Vite')!.cells.filter((cell) => cell.proven)
  const nameOf = (id: string) => frameworks.find((one) => one.id === id)!.label
  const tab = ({ id, label, big, socket }: (typeof APPS)[number]) => (
    <Tabs.Tab
      key={id}
      value={id}
      render={
        <Cap
          size={big ? 104 : 56}
          lit={!socket && app.id === id}
          className={socket ? 'dp-socket' : undefined}
        >
          <span>{label}</span>
        </Cap>
      }
    />
  )
  return (
    <Shell area="docs" framework={framework}>
      <Highlighted.Provider value={highlighted}>
        <Tabs.Root
          value={app.id}
          onValueChange={(id) =>
            void navigate(`${window.location.pathname}${window.location.search}#${id}`, {
              replace: true,
              shallow: true,
              scroll: false,
            })
          }
        >
          <Wall
            title="Does it fit the app I have?"
            lead="The packages run in any app of their framework. Two apps have a page of their own here. Press yours."
            actions={<PageActions markdown={shownPageMarkdown} />}
          >
            <Tabs.List render={<Case join />} className="dp-apps" aria-label="Your app">
              <div className="dp-apps-big" role="presentation">
                {APPS.filter((one) => one.big).map(tab)}
              </div>
              <div className="dp-apps-small" role="presentation">
                {APPS.filter((one) => !one.big).map(tab)}
              </div>
            </Tabs.List>
          </Wall>
          <div className="dp-panels">
            <Panel
              id="hamur-server"
              label="Hamur Server"
              install={web ? <WebNote fw={fw} /> : install(fw.id)}
              not={[
                <>
                  A module. There is none: the package goes beside the{' '}
                  <code>@hamur/adapter-{web ? '…' : fw.id}</code> your app has.
                </>,
                <>
                  A line in <code>hamur.config.ts</code>.
                </>,
              ]}
              styled={
                <>
                  <code>hamur init --theme</code> starts an app with it, in{' '}
                  {list.format(frameworks.map((one) => one.label))}.{' '}
                  <a href={withFramework('/integrations/hamur-server', fw.id)}>
                    The Hamur Server page
                  </a>
                </>
              }
            >
              {!web && lines(fw.id, `app/components/SwitchExample.${fw.ext}`)}
            </Panel>
            <Panel
              id="nuxt"
              label="Nuxt"
              install={<Command command="npm install @hamur/ui-nuxt" label="Install command" />}
              not={[
                'Imports. Every component and composable is there by name.',
                'Work for server rendering. Pages render on the server and hydrate with no mismatch.',
                'Pruning. A component no template uses stays out of the bundle.',
              ]}
              styled={
                <>
                  A script builds it in Nuxt too, on <code>@hamur/ui-vue</code>.{' '}
                  <a href={installationHref('nuxt', 'vue')}>The steps</a>, and{' '}
                  <a href="/integrations/nuxt">the Nuxt page</a> for the module.
                </>
              }
            >
              <CodeBlock code={NUXT_CONFIG} lang="typescript" name="nuxt.config.ts" />
              <CodeBlock code={NUXT_USE} lang="vue" name="app/pages/index.vue" />
            </Panel>
            <Panel
              id="vite"
              label="Vite"
              install={
                web ? (
                  <WebNote fw={fw} />
                ) : fw.id === 'angular' ? (
                  <p>Angular has an app of its own: press Angular above.</p>
                ) : (
                  install(fw.id)
                )
              }
              not={['A Vite plugin of ours. There is none.']}
              styled={
                <>
                  A script builds it with {list.format(vite.map((cell) => nameOf(cell.framework)))}.
                  It adds Tailwind CSS and a <code>components.json</code>.{' '}
                  <a href={installationHref(`vite-${viteApp(fw.id)}`, viteApp(fw.id))}>The steps</a>
                </>
              }
            >
              {!web && fw.id !== 'angular' && lines(fw.id, `src/SwitchExample.${fw.ext}`)}
            </Panel>
            <Panel
              id="sveltekit"
              label="SvelteKit"
              install={install('svelte')}
              not={['An adapter or plugin of ours. There is none.']}
              styled={
                <>
                  A script builds it, with shadcn-svelte’s CLI.{' '}
                  <a href={installationHref('sveltekit', 'svelte')}>The steps</a>
                </>
              }
            >
              {lines('svelte', 'src/lib/SwitchExample.svelte')}
            </Panel>
            <Panel
              id="angular"
              label="Angular"
              install={install('angular')}
              not={['A module to register. Each part is imported where it is used.']}
              styled={
                <>
                  A script builds it in a new Angular CLI app.{' '}
                  <a href={installationHref('angular', 'angular')}>The steps</a>
                </>
              }
            >
              {lines('angular', 'src/app/switch-example.ts')}
            </Panel>
            <Tabs.Panel value="solidstart" keepMounted className="dp-panel">
              <div className="u-prose">
                <h2 className="sr">SolidStart</h2>
                <h3>Not yet</h3>
                <p>{reasons.solidstart}</p>
                <p>
                  Until then, Solid runs in{' '}
                  {UI_ON ? (
                    <a href={installationHref('vite-solid', 'solid')}>a Vite app</a>
                  ) : (
                    'a Vite app'
                  )}{' '}
                  and in <a href="/integrations/hamur-server?framework=solid">Hamur Server</a>.
                </p>
              </div>
            </Tabs.Panel>
          </div>
        </Tabs.Root>
      </Highlighted.Provider>
      <div className="ds-wide">
        <div className="u-prose dp-wide">
          {UI_ON && (
            <Section id="proof" title="What a script has built">
              <p>
                For the styled layer, a script in the repository creates each of these apps, adds
                the components, type-checks and builds it. An app that is not here has not been
                tried.
              </p>
              <ScrollBox label="Apps a script has built">
                <table className="u-tbl">
                  <thead>
                    <tr>
                      <th scope="col">App</th>
                      {frameworks.map((one) => (
                        <th key={one.id} scope="col">
                          {one.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {proof.map(({ name, cells }) => (
                      <tr key={name}>
                        <th scope="row">{name}</th>
                        {cells.map(({ framework: id, app: built, proven }) => (
                          <td key={id}>
                            {built && proven ? (
                              <a
                                href={installationHref(built, id)}
                                aria-label={`Built: ${name} with ${nameOf(id)}`}
                              >
                                Built
                              </a>
                            ) : built ? (
                              'Not yet'
                            ) : (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="sr">Not in the list</span>
                              </>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollBox>
            </Section>
          )}
          <Section id="tools" title="Tools it works with">
            <ul className="dp-list">
              {UI_ON && (
                <li>
                  <a className="dp-row" href={withFramework('/ui/cli', fw.id)}>
                    <b>shadcn’s CLI</b>{' '}
                    <span>
                      Writes the styled files into your app. SvelteKit uses shadcn-svelte’s.
                    </span>
                  </a>
                </li>
              )}
              <li>
                <a className="dp-row" href={withFramework('/mcp', fw.id)}>
                  <b>Coding agents</b>{' '}
                  <span>
                    An MCP server on this site, and <code>@hamur/ui-mcp</code> to run on your
                    machine.
                  </span>
                </a>
              </li>
            </ul>
          </Section>
        </div>
      </div>
    </Shell>
  )
}
