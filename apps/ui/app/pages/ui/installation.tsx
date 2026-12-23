/**
 * `/ui/installation`: one tab per app. A proven app's tab shows the steps
 * `packages/ui/scripts/shadcn-proof.ts` runs for it, read from the file the proof reads them from
 * (`packages/ui/docs/installation.ts`), then the theme and a first component from this site's
 * registry, and the `cn` helper every item imports. An app the proof does not create yet (Nuxt,
 * SolidStart) says why and points at the proven app of its framework. The tabs follow the
 * section's framework (its first app), and choosing a tab of another framework changes it. The app
 * is in the address (`?app=`), so the page is rendered for each request and not ahead of it.
 */
import { read, useData, useHead, useRoute, useRouter } from '@hamur/adapter-react'
import { getUiInstallation } from '#server'
import { Tabs } from '@hamur/ui-react/tabs'
import type {
  App,
  Command as StepCommand,
  ProvenApp,
  Step,
} from '../../../../../packages/ui/docs/installation'
import { track } from '../../../../ui-showcase/src/api'
import { Case, Command, Section, Steps, Wall } from '../../components/parts'
import { Article } from '../../components/Shell'
import {
  EmittedFile,
  FileBlock,
  UiLayout,
  UiPager,
  addCommand,
  uiLinks,
} from '../../components/UiLayout'
import { named } from '../../lib/live'

/** A command as a person types it (the proof's prompt answers left out). */
const typed = (command: StepCommand) => [command.cmd, ...command.args].join(' ')

function StepBody({ step, at, fw }: { step: Step; at: number; fw: string }) {
  switch (step.kind) {
    case 'run':
      return (
        <>
          {step.commands.map((command, i) => (
            <Command
              key={i}
              command={typed(command)}
              label={`Step ${at} command${step.commands.length > 1 ? ` ${i + 1}` : ''}`}
            />
          ))}
        </>
      )
    case 'write':
      return <FileBlock name={step.path} code={step.content} lang={step.lang} />
    case 'json':
      return (
        <FileBlock
          name={step.paths.join(', ')}
          code={JSON.stringify(step.merge, null, 2)}
          lang="typescript"
        />
      )
    case 'replace':
      return <FileBlock name={step.path} code={`${step.to}\n`} lang={step.lang} />
    case 'adapter':
      return <Command command={named(`npm install @hamur/ui-${fw}`)} label={`Step ${at} command`} />
  }
}

function ProvenSteps({
  app,
  origin,
  tools,
}: {
  app: ProvenApp
  origin: string
  tools: { shadcn: string; shadcnSvelte: string }
}) {
  const fw = app.framework
  const dir = app.items
  return (
    <Steps>
      {app.steps.map((step, i) => (
        <li key={i} data-ui-step={step.kind}>
          <p>{step.text}</p>
          <StepBody step={step} at={i + 1} fw={fw} />
        </li>
      ))}
      <li data-ui-step="add">
        <p>
          Add the theme (<a href="/ui/theming">Theming</a>), then any component (
          <a href="/ui/cli">CLI</a>):
        </p>
        <Command
          command={addCommand(fw, `${origin}/r/${dir}/theme-neutral.json`, tools)}
          label="Theme command"
        />
        <Command
          command={addCommand(fw, `${origin}/r/${dir}/dialog.json`, tools)}
          label="Dialog command"
        />
        <p>Dialog pulls Button and the cn helper by their URLs.</p>
      </li>
    </Steps>
  )
}

export const reads = { page: read(getUiInstallation) }

export default function UiInstallation() {
  const { origin, apps, tools, utils } = useData(reads).page
  useHead({ title: 'Installation · UI', meta: [{ name: 'robots', content: 'noindex' }] })
  const { query } = useRoute()
  const { navigate } = useRouter()
  const asked = apps.find((a) => a.id === query.app)
  return (
    <UiLayout framework={asked?.framework}>
      {(fw) => {
        const current = asked ?? apps.find((a) => a.framework === fw.id && a.proven) ?? apps[0]
        const choose = (id: string) => {
          const next = apps.find((a) => a.id === id)
          if (!next) return
          void navigate(`/ui/installation?app=${next.id}`, {
            replace: true,
            shallow: true,
            scroll: false,
          })
          if (next.framework !== fw.id) track('framework_switch', { framework: next.framework })
        }
        return (
          <Tabs.Root value={current.id} onValueChange={(v) => choose(String(v))}>
            <Wall
              title="Pick your app"
              lead="The steps change with it. Each proven app is created, filled and built by a script in the repository, with these same commands."
            >
              <Case join>
                <Tabs.List className="ui-caps" aria-label="App">
                  {apps.map((a: App) => (
                    <Tabs.Tab
                      key={a.id}
                      value={a.id}
                      className="u-cap"
                      style={{ width: 'auto' }}
                      data-lit={a.id === current.id ? '' : undefined}
                      data-framework={a.framework}
                      data-ui-app={a.id}
                    >
                      {a.label}
                    </Tabs.Tab>
                  ))}
                </Tabs.List>
              </Case>
            </Wall>
            <Article
              toc={[
                { id: 'app', label: 'Set up the app' },
                { id: 'utils', label: 'The cn helper' },
              ]}
              links={uiLinks('packages/ui/docs/installation.ts')}
            >
              <Section id="app" title="Set up the app">
                <Tabs.Panel value={current.id} data-ui-install={current.id}>
                  {current.proven ? (
                    <>
                      <p>
                        The proof, <code>packages/ui/scripts/shadcn-proof.ts</code>, also answers
                        the tools&apos; prompts, which you answer yourself.
                      </p>
                      <ProvenSteps app={current} origin={origin} tools={tools} />
                    </>
                  ) : (
                    <div data-ui-unproven={current.id}>
                      <p>
                        <b>Not proven yet.</b> {current.reason}
                      </p>
                      <p>
                        Until it is, use{' '}
                        <button
                          type="button"
                          className="u-btn"
                          data-variant="link"
                          onClick={() => choose(current.instead)}
                        >
                          {apps.find((a) => a.id === current.instead)?.label}
                        </button>
                        , whose steps the proof runs.
                      </p>
                    </div>
                  )}
                </Tabs.Panel>
              </Section>
              <Section id="utils" title="The cn helper">
                <p>
                  Every component joins its classes with <code>cn</code>, which merges Tailwind
                  classes so a <code>class</code> you pass wins over the component&apos;s. The CLI
                  adds it with the first component; by hand it is this file:
                </p>
                {utils[fw.id]?.files.map((file) => (
                  <EmittedFile
                    key={file.target}
                    fw={fw.id}
                    target={file.target}
                    code={file.content}
                  />
                ))}
              </Section>
              <UiPager
                prev={{ href: '/ui', label: 'Introduction' }}
                next={{ href: '/ui/theming', label: 'Theming' }}
              />
            </Article>
          </Tabs.Root>
        )
      }}
    </UiLayout>
  )
}
