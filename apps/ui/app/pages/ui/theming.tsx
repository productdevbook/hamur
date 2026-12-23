/**
 * `/ui/theming`: the tokens `packages/ui/tokens/base.css` maps to Tailwind CSS (its
 * `@theme inline` block, read at build time), each with the neutral theme's light and dark value
 * from the `theme-neutral` item the registry serves, the radius scale, and how a token is added.
 */
import { read, useData, useHead } from '@hamur/adapter-react'
import { getUiTheming } from '#server'
import type { CSSProperties } from 'react'
import { CodeBlock, Command, Section, TocCase, Wall } from '../../components/parts'
import { ScrollBox } from '../../components/ScrollBox'
import { Article, type TocItem } from '../../components/Shell'
import {
  UI_CRUMB,
  UiLayout,
  UiPager,
  addCommand,
  registryDir,
  uiLinks,
} from '../../components/UiLayout'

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

/** A surface token, and what a component writes on it. */
const PAIRS = [
  ['primary', 'Send invite'],
  ['secondary', 'Save draft'],
  ['muted', '3 days ago'],
  ['accent', 'Hovered row'],
  ['card', 'A card'],
  ['popover', 'A menu'],
]

const TOC: TocItem[] = [
  { id: 'pairs', label: 'How tokens pair' },
  { id: 'tokens', label: 'Tokens' },
  { id: 'radius', label: 'Radius' },
  { id: 'install', label: 'Install the theme' },
  { id: 'add', label: 'Add a token' },
]

export const reads = { page: read(getUiTheming) }

export default function UiTheming() {
  const { light, dark, base, origin, tools } = useData(reads).page
  useHead({ title: 'Theming · UI', meta: [{ name: 'robots', content: 'noindex' }] })
  const both = (token: string) => `light-dark(${light[token]}, ${dark[token] ?? light[token]})`
  // The tokens base.css maps, in its order, then any the theme sets that it does not map (radius).
  const mapped = new Map(base.colors.map((c) => [c.token, c.utility]))
  const names = [
    ...mapped.keys(),
    ...Object.keys({ ...light, ...dark }).filter((name) => !mapped.has(name)),
  ]
  return (
    <UiLayout>
      {(fw) => (
        <>
          <Wall
            crumb={UI_CRUMB}
            title="Change one value"
            lead="Every color and the corner radius is a CSS variable with the name shadcn/ui gives it. Change a value and every component follows."
          >
            <TocCase items={TOC} />
          </Wall>
          <Article toc={TOC} links={uiLinks('apps/ui/app/pages/ui/theming.tsx')}>
            <Section id="pairs" title="How tokens pair">
              <p>
                Most tokens come in twos: a surface such as <code>--primary</code> and the color of
                text and icons on it, <code>--primary-foreground</code>. A theme only has to keep
                each pair readable.
              </p>
              <div className="ui-pairs">
                {PAIRS.map(([token, text]) => (
                  <div
                    key={token}
                    style={{ background: both(token), color: both(`${token}-foreground`) }}
                  >
                    <b>{text}</b>
                    <code className="ui-token">--{token}</code>
                  </div>
                ))}
              </div>
              <p>
                A few stand alone: <code>--border</code>, <code>--input</code> and{' '}
                <code>--ring</code> (the focus outline), the five chart colors, and{' '}
                <code>--radius</code>. The values live in two blocks of your stylesheet:{' '}
                <code>:root</code> holds the light ones and <code>.dark</code> the{' '}
                <a href="/ui/dark-mode">dark ones</a>. The components never name a color; they name
                a token.
              </p>
            </Section>
            <Section id="tokens" title="Tokens">
              <p>
                The theme maps each token to a Tailwind CSS color with <code>@theme inline</code>,
                so <code>--color-primary</code> gives <code>bg-primary</code>,{' '}
                <code>text-primary</code>, <code>border-primary</code> and the rest. This table is
                read from that mapping in <code>packages/ui/tokens/base.css</code>, with the neutral
                theme&apos;s values:
              </p>
              <ScrollBox label="Table of tokens">
                <table className="u-tbl ui-tokens" data-ui-tokens={names.length}>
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
              </ScrollBox>
              <p>A dot in the Dark column means the token keeps its light value in dark mode.</p>
            </Section>
            <Section id="radius" title="Radius">
              <p>
                One value, <code>--radius</code>, sets every corner. The rounded utilities are steps
                of it, so a rounder or squarer theme changes one line:
              </p>
              <ScrollBox label="Table of radius steps">
                <table className="u-tbl" data-ui-radii={base.radii.length}>
                  <thead>
                    <tr>
                      <th scope="col">Utility</th>
                      <th scope="col">Value</th>
                      <th scope="col">At {light.radius}</th>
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
                        <td>
                          <span
                            aria-hidden="true"
                            className="ui-corner"
                            style={
                              {
                                '--radius': light.radius,
                                borderTopLeftRadius: r.value,
                              } as CSSProperties
                            }
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollBox>
            </Section>
            <Section id="install" title="Install the theme">
              <p>
                An app that ran <code>shadcn init</code> already has these names and keeps its own
                values. Any other app adds the theme item, which writes the tokens, the{' '}
                <code>@theme inline</code> mapping and the base styles into its stylesheet:
              </p>
              <Command
                command={addCommand(
                  fw.id,
                  `${origin}/r/${registryDir(fw.id)}/theme-neutral.json`,
                  tools,
                )}
                label="Theme command"
              />
            </Section>
            <Section id="add" title="Add a token">
              <p>
                Give the token a value in both modes, then map it in <code>@theme inline</code>.
                Tailwind CSS then has <code>bg-warning</code> and{' '}
                <code>text-warning-foreground</code>:
              </p>
              <CodeBlock code={ADD_TOKEN} lang="css" name="app.css" />
            </Section>
            <UiPager
              prev={{ href: '/ui/installation', label: 'Installation' }}
              next={{ href: '/ui/dark-mode', label: 'Dark mode' }}
            />
          </Article>
        </>
      )}
    </UiLayout>
  )
}
