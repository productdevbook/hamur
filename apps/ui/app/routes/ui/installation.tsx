/**
 * `/ui/installation` (10 · Docs): one tab per app. A proven app's tab shows the steps
 * `packages/ui/scripts/shadcn-proof.ts` runs for it, read from the file the proof reads them from
 * (`packages/ui/docs/installation.ts`), then the theme and a first component from this site's
 * registry, and the `cn` helper every item imports. An app the proof does not create yet (Nuxt,
 * SolidStart) says why and points at the proven app of its framework. The tabs follow the
 * section's framework (its first app), and choosing a tab of another framework changes it.
 */
import { Tabs } from '@hamur/ui-react/tabs'
import { useState } from 'react'
import { useLoaderData, type LoaderFunctionArgs } from 'react-router'
import { frameworks } from '../../../../ui-showcase/src/site'
import type {
  App,
  Command as StepCommand,
  ProvenApp,
  Step,
} from '../../../../../packages/ui/docs/installation'
import { Code } from '../../components/LivePreview'
import { Command, EmittedFile, UiLayout, UiSection, addCommand } from '../../components/UiLayout'
import { named } from '../../lib/live'
import { installApps, proofTools, shownItem } from '../../lib/ui-registry.server'

export async function loader({ request }: LoaderFunctionArgs) {
  const origin = import.meta.env.DEV ? new URL(request.url).origin : __UI_ORIGIN__
  return { origin, apps: installApps(), tools: proofTools(), utils: shownItem('utils', origin) }
}

export const meta = () => [
  { title: 'Installation · UI · hamur' },
  { name: 'robots', content: 'noindex' },
]

/** A command as a person types it (the proof's prompt answers left out). */
const typed = (command: StepCommand) => [command.cmd, ...command.args].join(' ')

function StepFile({ name, code, lang }: { name: string; code: string; lang: string }) {
  return (
    <div className="u-box ui-file">
      <div className="u-row cp-codehead">
        <span className="cp-filetab" data-current="">
          {name}
        </span>
      </div>
      <Code code={code} lang={lang} />
    </div>
  )
}

function StepBody({ step, fw }: { step: Step; fw: string }) {
  switch (step.kind) {
    case 'run':
      return (
        <>
          {step.commands.map((command, i) => (
            <div key={i} className={i > 0 ? 'u-mt' : undefined}>
              <Command command={typed(command)} />
            </div>
          ))}
        </>
      )
    case 'write':
      return <StepFile name={step.path} code={step.content} lang={step.lang} />
    case 'json':
      return (
        <StepFile
          name={step.paths.join(', ')}
          code={JSON.stringify(step.merge, null, 2)}
          lang="typescript"
        />
      )
    case 'replace':
      return <StepFile name={step.path} code={`${step.to}\n`} lang={step.lang} />
    case 'adapter':
      return <Command command={named(`npm install @hamur/ui-${fw}`)} />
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
  const dir = fw === 'svelte' ? 'shadcn-svelte' : fw
  return (
    <ol className="ui-steps" data-ui-steps={app.id}>
      {app.steps.map((step, i) => (
        <li key={i} data-ui-step={step.kind}>
          <p className="u-p">{step.text}</p>
          <StepBody step={step} fw={fw} />
        </li>
      ))}
      <li data-ui-step="add">
        <p className="u-p">
          Add the theme (<a href="/ui/theming">Theming</a>), then any component (
          <a href="/ui/cli">CLI</a>):
        </p>
        <Command command={addCommand(fw, `${origin}/r/${dir}/theme-neutral.json`, tools)} />
        <div className="u-mt">
          <Command command={addCommand(fw, `${origin}/r/${dir}/dialog.json`, tools)} />
        </div>
        <p className="u-note">Dialog pulls Button and the cn helper by their URLs.</p>
      </li>
    </ol>
  )
}

export default function UiInstallation() {
  const { origin, apps, tools, utils } = useLoaderData<typeof loader>()
  // The tab the reader picked; it counts only while it belongs to the section's framework, so a
  // change in the header's menu shows that framework's first app.
  const [picked, setPicked] = useState<string | null>(null)
  return (
    <UiLayout
      section="Getting started"
      title="Installation"
      lead="Set up an app the way the registry's proof does, then add the theme and a component."
      toc={[
        { id: 'app', label: 'Set up the app' },
        { id: 'utils', label: 'The cn helper' },
      ]}
    >
      {(fw, setFramework) => {
        const current =
          apps.find((a) => a.id === picked && a.framework === fw.id) ??
          apps.find((a) => a.framework === fw.id && a.proven) ??
          apps[0]
        const choose = (id: string) => {
          const next = apps.find((a) => a.id === id)
          if (!next) return
          setPicked(next.id)
          if (next.framework !== fw.id) setFramework(next.framework)
        }
        return (
          <>
            <UiSection id="app" title="Set up the app">
              <p className="u-p">
                Each proven tab is what <code>packages/ui/scripts/shadcn-proof.ts</code> runs: it
                creates the app with these commands and files, adds the items with the CLI, then
                type-checks and builds the app. The proof also answers the tools&apos; prompts,
                which you answer yourself.
              </p>
              <Tabs.Root
                value={current.id}
                onValueChange={(v) => choose(String(v))}
                className="u-card"
              >
                <Tabs.List className="u-tabs" aria-label="App">
                  {apps.map((a: App) => {
                    const info = frameworks.find((f) => f.id === a.framework)
                    return (
                      <Tabs.Tab
                        key={a.id}
                        value={a.id}
                        className="u-row u-tab"
                        data-framework={a.framework}
                        data-ui-app={a.id}
                      >
                        <span
                          className="ds-dot"
                          style={{ background: info?.color }}
                          aria-hidden="true"
                        />
                        {a.label}
                      </Tabs.Tab>
                    )
                  })}
                  <Tabs.Indicator className="u-tabs-indicator" />
                </Tabs.List>
                <Tabs.Panel value={current.id} className="ui-pad" data-ui-install={current.id}>
                  {current.proven ? (
                    <ProvenSteps app={current} origin={origin} tools={tools} />
                  ) : (
                    <div data-ui-unproven={current.id}>
                      <p className="u-p">
                        <b>Not proven yet.</b> {current.reason}
                      </p>
                      <p className="u-p">
                        Until it is, use{' '}
                        <button
                          type="button"
                          className="u-btn"
                          data-variant="ghost"
                          onClick={() => choose(current.instead)}
                        >
                          {apps.find((a) => a.id === current.instead)?.label}
                        </button>
                        , whose steps the proof runs.
                      </p>
                    </div>
                  )}
                </Tabs.Panel>
              </Tabs.Root>
            </UiSection>
            <UiSection id="utils" title="The cn helper">
              <p className="u-p">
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
            </UiSection>
          </>
        )
      }}
    </UiLayout>
  )
}
