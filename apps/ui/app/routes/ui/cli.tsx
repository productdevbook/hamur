/**
 * `/ui/cli` (10 · Docs): adding items with shadcn's CLI (shadcn-svelte's for a SvelteKit app), what
 * the CLI does with an item, the registry's address layout (every pattern this build serves under
 * `/r/`, read from the in-memory registry), and versions (the Dialog's `<name>.versions.json`).
 */
import { useLoaderData, type LoaderFunctionArgs } from 'react-router'
import { Code } from '../../components/LivePreview'
import { Command, UiLayout, UiSection, addCommand } from '../../components/UiLayout'
import { NAME } from '../../lib/live'
import { itemVersions, proofTools, registryLayout, shownItem } from '../../lib/ui-registry.server'

export async function loader({ request }: LoaderFunctionArgs) {
  const origin = import.meta.env.DEV ? new URL(request.url).origin : __UI_ORIGIN__
  return {
    origin,
    tools: proofTools(),
    layout: registryLayout(origin),
    dialog: shownItem('dialog', origin),
    versions: itemVersions('dialog', origin),
  }
}

export const meta = () => [{ title: 'CLI · UI · hamur' }, { name: 'robots', content: 'noindex' }]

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

export default function UiCli() {
  const { origin, tools, layout, dialog, versions } = useLoaderData<typeof loader>()
  return (
    <UiLayout
      section="Getting started"
      title="CLI"
      lead="The registry is a set of JSON files at fixed addresses. shadcn's CLI reads them and writes the components into your app."
      toc={[
        { id: 'add', label: 'Add an item' },
        { id: 'what', label: 'What the CLI does' },
        { id: 'layout', label: 'Addresses' },
        { id: 'versions', label: 'Versions' },
      ]}
    >
      {(fw) => {
        const svelte = fw.id === 'svelte'
        const dir = svelte ? 'shadcn-svelte' : fw.id
        const item = dialog[fw.id]
        const version = versions[fw.id]
        return (
          <>
            <UiSection id="add" title="Add an item">
              <p className="u-p">
                In an app with a <code>components.json</code> (
                <a href="/ui/installation">Installation</a> writes one), pass an item&apos;s address
                to <code>add</code>. The file needs no entry for this registry: the address is the
                item&apos;s whole name. For {fw.label}:
              </p>
              <Command
                command={addCommand(fw.id, `${origin}/r/${dir}/<name>.json`, tools)}
                label="Add command"
              />
              <p className="u-p u-mt">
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
              {item && (
                <>
                  <p className="u-p">The Dialog, for example:</p>
                  <Command command={addCommand(fw.id, item.url, tools)} label="Dialog command" />
                </>
              )}
            </UiSection>
            <UiSection id="what" title="What the CLI does">
              <ul className="ui-list">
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
                  It writes each file with the registry&apos;s imports turned into your aliases, and
                  installs the npm packages the item lists.
                </li>
                <li>
                  The theme item writes no file: it adds its tokens, the <code>@theme inline</code>{' '}
                  mapping and the base styles to the stylesheet <code>components.json</code> names.
                </li>
              </ul>
              <p className="u-p">
                Once written, the files are yours to change. Nothing tracks them afterwards except
                the version comment each one carries (<a href="#versions">Versions</a>).
              </p>
            </UiSection>
            <UiSection id="layout" title="Addresses">
              <p className="u-p">
                Every file sits under <code>{origin}/r/</code>. <code>&lt;fw&gt;</code> is one of{' '}
                <code>react</code>, <code>vue</code>, <code>svelte</code>, <code>angular</code> and{' '}
                <code>solid</code>. These are the patterns this site serves, with an example of
                each:
              </p>
              <div className="u-box u-scroll">
                <table className="u-tbl" data-ui-layout={layout.length}>
                  <thead>
                    <tr>
                      <th scope="col">Address</th>
                      <th scope="col">Holds</th>
                      <th scope="col">Example</th>
                      <th scope="col">Files</th>
                    </tr>
                  </thead>
                  <tbody>
                    {layout.map((row) => (
                      <tr key={row.pattern} data-ui-pattern={row.pattern}>
                        <th scope="row">
                          <code>/r/{row.pattern}</code>
                        </th>
                        <td>{HOLDS[row.pattern] ?? '·'}</td>
                        <td>
                          <code>/r/{row.example}</code>
                        </td>
                        <td>{row.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </UiSection>
            <UiSection id="versions" title="Versions">
              <p className="u-p">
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
                    (the {fw.label} Dialog&apos;s, from <code>/r/{fw.id}/dialog.versions.json</code>
                    )
                  </>
                )}
                :
              </p>
              {version?.versions && (
                <div className="u-box" data-ui-versions={fw.id}>
                  <Code code={version.versions} lang="typescript" />
                </div>
              )}
              {svelte && (
                <p className="u-p">
                  The versions are the Svelte item&apos;s; shadcn-svelte&apos;s CLI takes the same
                  version from <code>/r/shadcn-svelte/&lt;name&gt;@&lt;version&gt;.json</code>.
                </p>
              )}
              <p className="u-note">
                Behavior updates do not come through the CLI: they arrive with the headless package,
                by <code>npm update</code>.
              </p>
            </UiSection>
          </>
        )
      }}
    </UiLayout>
  )
}
