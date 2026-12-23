/**
 * `/ui/cli`: adding items with shadcn's CLI (shadcn-svelte's for a SvelteKit app), what
 * the CLI does with an item, the registry's address layout (every pattern this build serves under
 * `/r/`, read from the in-memory registry), and versions (the Dialog's `<name>.versions.json`).
 * Enter on the wall writes the Dialog's files, as the command does in an app.
 */
import { useRef, useState } from 'react'
import { read, useData, useHead } from '@hamur/adapter-react'
import { getUiCli } from '#server'
import { Cap } from '../../components/Cap'
import { Case, CodeBlock, Command, Section, Wall } from '../../components/parts'
import { ScrollBox } from '../../components/ScrollBox'
import { Article } from '../../components/Shell'
import {
  UI_CRUMB,
  UiLayout,
  UiPager,
  addCommand,
  registryDir,
  uiLinks,
} from '../../components/UiLayout'
import { NAME, named } from '../../lib/live'
import { useShortcuts } from '../../lib/shortcuts'
import { landsAt } from '../../lib/ui-code'

/** What each address pattern holds; a pattern the build serves without a line here still shows. */
const HOLDS: Record<string, string> = {
  '<fw>/<name>.json': 'The item at its latest version, in shadcn’s registry-item schema.',
  '<fw>/<name>@<version>.json':
    'The item at one version; the address never changes what it serves.',
  '<fw>/<name>.versions.json': 'Every version of the item with its hash, and which one is latest.',
  '<fw>/registry.json': 'The index of the framework’s items, without their file contents.',
  'shadcn-svelte/<name>.json': 'The Svelte item in shadcn-svelte’s schema, at its latest version.',
  'shadcn-svelte/<name>@<version>.json': 'The same, at one version.',
}

export const reads = { page: read(getUiCli) }

export default function UiCli() {
  const { origin, tools, layout, dialog, versions, writes } = useData(reads).page
  useHead({ title: 'CLI · UI', meta: [{ name: 'robots', content: 'noindex' }] })
  return (
    <UiLayout>
      {(fw) => {
        const svelte = fw.id === 'svelte'
        const dir = registryDir(fw.id)
        const item = dialog[fw.id]
        const version = versions[fw.id]
        return (
          <>
            <Wall
              crumb={UI_CRUMB}
              title="One command, your files"
              lead="The registry is a set of JSON files at fixed addresses. shadcn's CLI reads them and writes the components into your app. Press Enter."
            >
              {item && (
                <Terminal
                  key={fw.id}
                  command={addCommand(fw.id, item.url, tools)}
                  files={(writes[fw.id] ?? []).map((target) => landsAt(target, fw.id))}
                  install={named(`npm install ${item.dependencies.join(' ')}`)}
                />
              )}
            </Wall>
            <Article
              toc={[
                { id: 'add', label: 'Add an item' },
                { id: 'what', label: 'What the CLI does' },
                { id: 'layout', label: 'Addresses' },
                { id: 'versions', label: 'Versions' },
              ]}
              links={uiLinks('apps/ui/app/pages/ui/cli.tsx')}
            >
              <Section id="add" title="Add an item">
                <p>
                  In an app with a <code>components.json</code> (
                  <a href="/ui/installation">Installation</a> writes one), pass an item&apos;s
                  address to <code>add</code>. The file needs no entry for this registry: the
                  address is the item&apos;s whole name. For {fw.label}:
                </p>
                <Command
                  command={addCommand(fw.id, `${origin}/r/${dir}/<name>.json`, tools)}
                  label="Add command"
                />
                <p>
                  {svelte ? (
                    <>
                      A SvelteKit app uses shadcn-svelte&apos;s CLI and the items under{' '}
                      <code>/r/shadcn-svelte/</code>. shadcn&apos;s CLI places Svelte files too, but
                      leaves the <code>@/</code> imports inside a <code>.svelte</code> file as they
                      are, and a SvelteKit app cannot resolve them; shadcn-svelte&apos;s CLI writes
                      the app&apos;s own aliases.
                    </>
                  ) : (
                    <>
                      The pinned version is the one the registry&apos;s proof runs. A SvelteKit app
                      uses <code>{tools.shadcnSvelte}</code> instead, with the items under{' '}
                      <code>/r/shadcn-svelte/</code>.
                    </>
                  )}
                </p>
              </Section>
              <Section id="what" title="What the CLI does">
                <ol>
                  <li>
                    It reads <code>components.json</code> for the folders and import aliases, so a
                    file lands where your app imports it from.
                  </li>
                  <li>
                    It fetches the item, then every item named in its{' '}
                    <code>registryDependencies</code>, each by its full address
                    {item && item.registryDependencies.length > 0 && (
                      <>
                        {' '}
                        (the Dialog pulls{' '}
                        {item.registryDependencies.map((dep, i) => (
                          <span key={dep}>
                            {i > 0 && ' and '}
                            <code>{dep}</code>
                          </span>
                        ))}
                        )
                      </>
                    )}
                    .
                  </li>
                  <li>
                    It writes each file with the registry&apos;s imports turned into your aliases,
                    and installs the npm packages the item lists.
                  </li>
                  <li>
                    The theme item writes no file: it adds its tokens, the{' '}
                    <code>@theme inline</code> mapping and the base styles to the stylesheet{' '}
                    <code>components.json</code> names.
                  </li>
                </ol>
                <p>
                  Once written, the files are yours to change. Nothing tracks them afterwards except
                  the version comment each one carries (<a href="#versions">Versions</a>).
                </p>
              </Section>
              <Section id="layout" title="Addresses">
                <p>
                  Every file sits under <code>{origin}/r/</code>. <code>&lt;fw&gt;</code> is one of{' '}
                  <code>react</code>, <code>vue</code>, <code>svelte</code>, <code>angular</code>{' '}
                  and <code>solid</code>.
                </p>
                <ScrollBox label="The registry's addresses">
                  <table className="u-tbl ui-addresses" data-ui-layout={layout.length}>
                    <thead>
                      <tr>
                        <th scope="col">Address, with an example</th>
                        <th scope="col">Holds</th>
                        <th scope="col">Files</th>
                      </tr>
                    </thead>
                    <tbody>
                      {layout.map((row) => (
                        <tr key={row.pattern} data-ui-pattern={row.pattern}>
                          <th scope="row">
                            <code>/r/{row.pattern}</code>
                            <small>/r/{row.example}</small>
                          </th>
                          <td>{HOLDS[row.pattern] ?? '·'}</td>
                          <td>{row.count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </ScrollBox>
              </Section>
              <Section id="versions" title="Versions">
                <p>
                  Each item has a version, and every file it writes names it in a comment, such as{' '}
                  <code>
                    {NAME}/ui dialog@{version?.version ?? '1.0.0'}
                  </code>
                  . The comment stays when you edit the file, so you know which version you started
                  from. To add exactly that version again, use the address with{' '}
                  <code>@&lt;version&gt;</code>; to see what is newer, read the item&apos;s{' '}
                  <code>versions.json</code>
                  {version && (
                    <>
                      {' '}
                      (the {fw.label} Dialog&apos;s, from{' '}
                      <code>/r/{fw.id}/dialog.versions.json</code>)
                    </>
                  )}
                  :
                </p>
                {version?.versions && (
                  <div data-ui-versions={fw.id}>
                    <CodeBlock
                      code={version.versions}
                      lang="typescript"
                      name={`/r/${fw.id}/dialog.versions.json`}
                    />
                  </div>
                )}
                {svelte && (
                  <p>
                    The versions are the Svelte item&apos;s; shadcn-svelte&apos;s CLI takes the same
                    version from <code>/r/shadcn-svelte/&lt;name&gt;@&lt;version&gt;.json</code>.
                  </p>
                )}
                <p>
                  Behavior updates do not come through the CLI: they arrive with the headless
                  package, by <code>npm update</code>.
                </p>
              </Section>
              <UiPager
                prev={{ href: '/ui/dark-mode', label: 'Dark mode' }}
                next={{ href: '/ui/themes', label: 'Themes' }}
              />
            </Article>
          </>
        )
      }}
    </UiLayout>
  )
}

/** The Dialog's command, and what it writes once Enter runs it. */
function Terminal({
  command,
  files,
  install,
}: {
  command: string
  files: string[]
  install: string
}) {
  const board = useRef<HTMLDivElement>(null)
  const [runs, setRuns] = useState(0)
  const run = () => setRuns((n) => n + 1)
  useShortcuts(board, (key) => {
    const at = document.activeElement
    if (key !== 'Enter' || (at && at !== document.body && at.id !== 'main')) return false
    run()
    return true
  })
  return (
    <Case join ref={board} className="ui-cli" data-ui-runs={runs}>
      <div>
        <Command command={command} label="Dialog command" />
        <Cap name="Enter" size={56} width={2.2} lit data-key="Enter" onClick={run}>
          Enter
        </Cap>
      </div>
      <ul key={runs} data-ran={runs > 0 || undefined} data-many={files.length > 6 || undefined}>
        {files.map((file) => (
          <li key={file}>{file}</li>
        ))}
        <li data-npm="">{install}</li>
      </ul>
      <p role="status" className="sr">
        {runs > 0 && `${files.length} files written, then ${install}`}
      </p>
    </Case>
  )
}
