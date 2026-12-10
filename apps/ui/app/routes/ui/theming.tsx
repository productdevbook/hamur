/**
 * `/ui/theming` (10 · Docs): the tokens `packages/ui/tokens/base.css` maps to Tailwind CSS (its
 * `@theme inline` block, read at build time), each with the neutral theme's light and dark value
 * from the `theme-neutral` item the registry serves, the radius scale, and how a token is added.
 */
import { useLoaderData, type LoaderFunctionArgs } from 'react-router'
import { Code } from '../../components/LivePreview'
import { Command, UiLayout, UiSection, addCommand } from '../../components/UiLayout'
import { baseTokens, proofTools, themeTokens } from '../../lib/ui-registry.server'

export async function loader({ request }: LoaderFunctionArgs) {
  const origin = import.meta.env.DEV ? new URL(request.url).origin : __UI_ORIGIN__
  return { ...themeTokens(origin), base: baseTokens(), origin, tools: proofTools() }
}

export const meta = () => [
  { title: 'Theming · UI · hamur' },
  { name: 'robots', content: 'noindex' },
]

const ADD_TOKEN = `:root {
  --warning: oklch(0.84 0.16 84);
  --warning-foreground: oklch(0.28 0.07 46);
}
.dark {
  --warning: oklch(0.41 0.11 46);
  --warning-foreground: oklch(0.99 0.02 95);
}

@theme inline {
  --color-warning: var(--warning);
  --color-warning-foreground: var(--warning-foreground);
}`

export default function UiTheming() {
  const { light, dark, base, origin, tools } = useLoaderData<typeof loader>()
  // The tokens base.css maps, in its order, then any the theme sets that it does not map (radius).
  const mapped = new Map(base.colors.map((c) => [c.token, c.utility]))
  const names = [
    ...mapped.keys(),
    ...Object.keys({ ...light, ...dark }).filter((name) => !mapped.has(name)),
  ]
  return (
    <UiLayout
      section="Getting started"
      title="Theming"
      lead="Every color and the corner radius is a CSS variable with the name shadcn/ui gives it. Change a value and every component follows."
      toc={[
        { id: 'pairs', label: 'How tokens pair' },
        { id: 'tokens', label: 'Tokens' },
        { id: 'radius', label: 'Radius' },
        { id: 'install', label: 'Install the theme' },
        { id: 'add', label: 'Add a token' },
      ]}
    >
      {(fw) => (
        <>
          <UiSection id="pairs" title="How tokens pair">
            <p className="u-p">
              Most tokens come in twos: a surface such as <code>--primary</code> and the color of
              text and icons on it, <code>--primary-foreground</code>. A component that paints{' '}
              <code>bg-primary</code> writes its label in <code>text-primary-foreground</code>, so a
              theme only has to keep each pair readable. A few tokens stand alone:{' '}
              <code>--border</code>, <code>--input</code> and <code>--ring</code> (the focus
              outline), the five chart colors, and <code>--radius</code>.
            </p>
            <p className="u-p">
              The values live in two blocks of your stylesheet: <code>:root</code> holds the light
              ones and <code>.dark</code> the dark ones (<a href="/ui/dark-mode">Dark mode</a>). The
              components never name a color; they name a token.
            </p>
          </UiSection>
          <UiSection id="tokens" title="Tokens">
            <p className="u-p">
              The theme maps each token to a Tailwind CSS color with <code>@theme inline</code>, so{' '}
              <code>--color-primary</code> gives <code>bg-primary</code>, <code>text-primary</code>,{' '}
              <code>border-primary</code> and the rest. This table is read from that mapping in{' '}
              <code>packages/ui/tokens/base.css</code>, with the neutral theme&apos;s values:
            </p>
            <div className="u-box u-scroll">
              <table className="u-tbl" data-ui-tokens={names.length}>
                <thead>
                  <tr>
                    <th scope="col">Token</th>
                    <th scope="col">Tailwind CSS</th>
                    <th scope="col">Light</th>
                    <th scope="col">Dark</th>
                  </tr>
                </thead>
                <tbody>
                  {names.map((name) => (
                    <tr key={name} data-ui-token={name}>
                      <th scope="row">
                        <code>--{name}</code>
                      </th>
                      <td>
                        {mapped.has(name) ? (
                          <code>--color-{mapped.get(name)}</code>
                        ) : name === 'radius' && base.radii.length > 0 ? (
                          <a href="#radius">
                            <code>--radius-*</code>
                          </a>
                        ) : (
                          '·'
                        )}
                      </td>
                      {[light[name], dark[name]].map((value, i) => (
                        <td key={i}>
                          {value && name !== 'radius' && (
                            <span
                              aria-hidden="true"
                              className="ui-swatch"
                              style={{ background: value }}
                            />
                          )}
                          <code>{value ?? '·'}</code>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="u-note">
              A dot in the Dark column means the token keeps its light value in dark mode.
            </p>
          </UiSection>
          <UiSection id="radius" title="Radius">
            <p className="u-p">
              One value, <code>--radius</code>, sets every corner. The rounded utilities are steps
              of it, so a rounder or squarer theme changes one line:
            </p>
            <div className="u-box u-scroll">
              <table className="u-tbl" data-ui-radii={base.radii.length}>
                <thead>
                  <tr>
                    <th scope="col">Utility</th>
                    <th scope="col">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {base.radii.map((r) => (
                    <tr key={r.size}>
                      <th scope="row">
                        <code>rounded-{r.size}</code>
                      </th>
                      <td>
                        <code>{r.value}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </UiSection>
          <UiSection id="install" title="Install the theme">
            <p className="u-p">
              An app that ran <code>shadcn init</code> already has these names and keeps its own
              values. Any other app adds the theme item, which writes the tokens, the{' '}
              <code>@theme inline</code> mapping and the base styles into its stylesheet:
            </p>
            <Command
              command={addCommand(
                fw.id,
                `${origin}/r/${fw.id === 'svelte' ? 'shadcn-svelte' : fw.id}/theme-neutral.json`,
                tools,
              )}
              label="Theme command"
            />
          </UiSection>
          <UiSection id="add" title="Add a token">
            <p className="u-p">
              Give the token a value in both modes, then map it in <code>@theme inline</code>.
              Tailwind CSS then has <code>bg-warning</code> and <code>text-warning-foreground</code>
              :
            </p>
            <div className="u-box">
              <Code code={ADD_TOKEN} lang="css" />
            </div>
          </UiSection>
        </>
      )}
    </UiLayout>
  )
}
