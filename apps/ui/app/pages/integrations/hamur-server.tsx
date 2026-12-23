/**
 * `/integrations/hamur-server`: the components in a Hamur Server app. The adapter and the package of
 * the reader's library stand side by side on the wall; the text is about the pair.
 */
import { read, useData, useHead } from '@hamur/adapter-react'
import { getHamurServer } from '#server'
import { GITHUB_URL } from '../../../../ui-showcase/src/layout'
import { frameworks } from '../../../../ui-showcase/src/shared'
import { Cap } from '../../components/Cap'
import { Highlighted } from '../../components/Code'
import { FrameworkCaps } from '../../components/FrameworkCaps'
import { useFrameworkParam } from '../../components/links'
import { PageActions } from '../../components/PageActions'
import { Case, CodeBlock, Command, Section, Wall } from '../../components/parts'
import { withFramework } from '../../components/Sections'
import { Article, Shell, type TocItem } from '../../components/Shell'
import { integrationPage } from '../../lib/integration-pages'
import { installationHref } from '../../lib/integrations'
import { UI_ON } from '../../lib/nav'
import { shownPageMarkdown } from '../../lib/page-markdown'
import { SERVER_URL } from '../../lib/urls'
import { isWeb } from '../../lib/web'
import '../../lib/docs-pages.css'

const PAGE = integrationPage('hamur-server')

export const reads = { page: read(getHamurServer) }

/** What the page shares when its link is posted (`app.tsx`). */
export const meta = { share: { title: PAGE.label, text: PAGE.text } }

const TOC: TocItem[] = [
  { id: 'have', label: 'In an app you have' },
  ...(UI_ON
    ? [
        { id: 'new', label: 'A new app with a theme' },
        { id: 'styled', label: 'The styled layer by hand' },
      ]
    : []),
  { id: 'server', label: 'What Hamur Server is' },
]

const LIBRARIES = new Intl.ListFormat('en-GB').format(frameworks.map((one) => one.label))

export default function HamurServer() {
  const { code, commands, highlighted } = useData(reads).page
  useHead({ title: PAGE.label, meta: [{ name: 'description', content: PAGE.text }] })
  const framework = useFrameworkParam()
  const [fw, setFramework] = framework
  const web = isWeb(fw)
  const example = code[fw.id]
  const command = commands[fw.id]
  return (
    <Shell area="docs" framework={framework}>
      <Wall
        crumb={<a href={withFramework('/integrations', fw.id)}>Integrations</a>}
        title="Nothing to configure"
        lead="A Hamur Server app has the adapter of its library. The components of the same library go beside it. There is no module, because none is needed."
        actions={
          <PageActions markdown={shownPageMarkdown}>
            <a className="u-act" href={SERVER_URL}>
              server.hamur.dev
            </a>
          </PageActions>
        }
      >
        <Case join className="dp-pair">
          <FrameworkCaps
            frameworks={frameworks}
            current={fw}
            onChange={setFramework}
            label="Library"
          />
          <div className="dp-pair-names" role="status">
            {web ? (
              <p>Pick one of the five libraries.</p>
            ) : (
              <>
                <Cap>
                  <span>@hamur/adapter-{fw.id}</span>
                </Cap>
                <Cap lit>
                  <span>@hamur/ui-{fw.id}</span>
                </Cap>
              </>
            )}
          </div>
        </Case>
      </Wall>
      <Highlighted.Provider value={highlighted}>
        <Article
          toc={TOC}
          links={[
            { href: SERVER_URL, label: 'Hamur Server docs' },
            { href: GITHUB_URL, label: 'Source on GitHub' },
            { href: `${GITHUB_URL}/issues/new`, label: 'Report an issue' },
          ]}
        >
          <Section id="have" title="In an app you have">
            {web ? (
              <p>
                These steps are for the five framework packages. In a plain page,{' '}
                <code>@hamur/ui-web</code> needs no integration: see{' '}
                <a href="/handbook/quick-start?framework=web">Quick start</a>.
              </p>
            ) : (
              <>
                <Command command={`npm install @hamur/ui-${fw.id}`} label="Install command" />
                <p>Then use a component in any file of the app. A Switch, unstyled:</p>
                <CodeBlock
                  code={example.code}
                  lang={example.lang}
                  name={`app/components/SwitchExample.${fw.ext}`}
                />
              </>
            )}
            <p>
              Your classes and CSS go on the parts, as in{' '}
              <a href={withFramework('/handbook/styling', fw.id)}>Styling</a>. This site is a Hamur
              Server app that does it.
            </p>
          </Section>
          {UI_ON && (
            <Section id="new" title="A new app with a theme">
              <p>
                Make a theme on <a href={withFramework('/ui/create', fw.id)}>Create</a>, and pass
                its code to <code>--theme</code>:
              </p>
              {command && <Command command={command.create} label="Create command" />}
              <p>
                It works with {LIBRARIES}, and with the basic starter. Bun has to be installed. The
                command adds:
              </p>
              <ul>
                <li>the Tailwind CSS module,</li>
                <li>
                  <code>app/styles/app.css</code> with the theme, and the app root that imports it,
                </li>
                <li>the headless package of your library,</li>
                <li>
                  <code>components.json</code>, so the next command can add a component.
                </li>
              </ul>
              {command && <Command command={command.add} label="Add command" />}
            </Section>
          )}
          {UI_ON && (
            <Section id="styled" title="The styled layer by hand">
              <p>
                The same result step by step, for an app you already have, is on{' '}
                <a href={web ? '/ui/installation' : installationHref(`hamur-${fw.id}`, fw.id)}>
                  Installation
                </a>
                . A script creates the app in each of the five libraries, type-checks it and builds
                it.
              </p>
            </Section>
          )}
          <Section id="server" title="What Hamur Server is">
            <p>
              A full-stack web framework for Bun, for React, Vue, Preact, Svelte, Solid, Angular and
              plain HTML: file routing, data loading, server handlers, head and SEO, with zero
              runtime dependencies. It deploys to Bun, Node, Cloudflare Workers or a static host.
            </p>
            <p>
              It is a product of its own, with its own versions and docs, and these components do
              not need it.
            </p>
            <p>
              <a className="u-btn" data-variant="primary" href={SERVER_URL}>
                server.hamur.dev
              </a>
            </p>
          </Section>
          <nav aria-label="Previous and next" className="u-pager">
            <a href={withFramework('/integrations', fw.id)} rel="prev">
              <span>Previous</span>
              All integrations
            </a>
            <a href={withFramework('/integrations/nuxt', fw.id)} rel="next">
              <span>Next</span>
              Nuxt
            </a>
          </nav>
        </Article>
      </Highlighted.Provider>
    </Shell>
  )
}
