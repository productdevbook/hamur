/**
 * `/ui/themes`: the preset themes (shadcn's base colors, the registry's `theme-<name>` items) on the
 * styled parts, each token editable in light and dark, and the command and the CSS block of the
 * result.
 *
 * Live edits: the site renames the theme's tokens `--ui-*` and its dark mode is
 * `:root[data-theme='dark']` (`lib/ui-vite.ts`, `fitToSite`). A `<style>` here sets every token of
 * the chosen preset, edits applied, on `:root:root` and `:root:root[data-theme='dark']`, which
 * outrank the compiled ones, so the previews and their portalled popups (Select, Dialog) read the
 * edits. Chart's `--chart-N` follow, as the surface maps them to `--ui-chart-N`.
 */
import { read, useData, useHead, useHydrated } from '@hamur/adapter-react'
import { getUiThemes } from '#server'
import { useMemo, useState } from 'react'
import { Cap } from '../../components/Cap'
import { Case, CodeBlock, Command, Section, Wall } from '../../components/parts'
import { Article, type TocItem } from '../../components/Shell'
import { UiLayout, UiPager, addCommand, registryDir, uiLinks } from '../../components/UiLayout'
import { Wait } from '../../components/Wait'
import { later } from '../../lib/later'
import { themeCards, themeParts } from '../../lib/shapes/themes'
import { useThemeChoice, useTheme } from '../../lib/theme'
import { countWord } from '../../lib/ui-code'
import { PresetCaps } from '../../ui-themes/PresetCaps'
import { declarations, type Mode, type Tokens } from '../../ui-themes/tokens'
import '../../lib/ui-tailwind.css'

const ThemeCards = later(() =>
  import('../../ui-themes/ThemeCards').then((mod) => ({ default: mod.ThemeCards })),
)
const MoreParts = later(() =>
  import('../../ui-themes/ThemeCards').then((mod) => ({ default: mod.MoreParts })),
)

const RADIUS = 'radius'
const RADII = { min: 0, max: 1.5, step: 0.125 }

const TOC: TocItem[] = [
  { id: 'tokens', label: 'Tokens' },
  { id: 'more', label: 'More parts' },
  { id: 'export', label: 'Export' },
]

/** Whether the browser takes the value for the token (a color, or a length for the radius). */
function valid(name: string, value: string) {
  if (typeof CSS === 'undefined') return true
  return CSS.supports(name === RADIUS ? 'border-radius' : 'color', value.trim())
}

/** The preset's values with the valid edits on top, in the preset's order. */
function merged(base: Tokens, edits: Tokens): Tokens {
  const out: Tokens = {}
  for (const [name, value] of Object.entries(base)) {
    const edit = edits[name]
    out[name] = edit !== undefined && valid(name, edit) ? edit.trim() : value
  }
  return out
}

/** The block a reader pastes over the theme's `:root` and `.dark` (shadcn's token names). */
function exportedCss(light: Tokens, dark: Tokens) {
  const block = (selector: string, tokens: Tokens) =>
    `${selector} {\n${declarations(tokens)
      .map((line) => `  ${line}`)
      .join('\n')}\n}`
  return `${block(':root', light)}\n\n${block('.dark', dark)}\n`
}

/** The same tokens under the site's names, for the previews. */
const liveCss = (light: Tokens, dark: Tokens) =>
  [
    `:root:root { ${declarations(light, 'ui-').join(' ')} }`,
    `:root:root[data-theme='dark'] { ${declarations(dark, 'ui-').join(' ')} }`,
  ].join('\n')

export const reads = { page: read(getUiThemes) }

export default function UiThemes() {
  const { presets, origin, tools } = useData(reads).page
  useHead({ title: 'Themes · UI', meta: [{ name: 'robots', content: 'noindex' }] })
  const hydrated = useHydrated()
  const [name, setName] = useState(presets[0].name)
  const [edits, setEdits] = useState<Record<Mode, Tokens>>({ light: {}, dark: {} })
  const [mode] = useTheme()
  const [, choose] = useThemeChoice()
  const preset = presets.find((p) => p.name === name) ?? presets[0]
  const light = useMemo(() => merged(preset.light, edits.light), [preset, edits.light])
  const dark = useMemo(() => merged(preset.dark, edits.dark), [preset, edits.dark])
  const css = exportedCss(light, dark)
  const changed = Object.keys(edits.light).length + Object.keys(edits.dark).length > 0
  const edit = (token: string, value: string, where: Mode = mode) =>
    setEdits((now) => {
      const { [token]: _, ...rest } = now[where]
      const kept = value === preset[where][token] ? rest : { ...rest, [token]: value }
      return { ...now, [where]: kept }
    })
  const reset = () => setEdits({ light: {}, dark: {} })
  return (
    <UiLayout>
      {(fw) => (
        <div data-ui-themes={name}>
          <style data-ui-theme-live="">{liveCss(light, dark)}</style>
          <Wall
            title={`${countWord(presets.length)} sets of caps`}
            lead="shadcn/ui's base colors, each one an item in the registry. Pick one, change any token, copy the result."
          >
            <div className="ui-theme-stage">
              <Wait shape={themeCards} pending={!hydrated}>
                <ThemeCards />
              </Wait>
            </div>
            <Case join className="ui-bar">
              <span>Base color</span>
              <PresetCaps
                presets={presets}
                value={name}
                onChange={(next) => {
                  setName(next)
                  reset()
                }}
              />
              <div className="ui-caps" role="group" aria-label="Mode">
                {(['light', 'dark'] as const).map((each) => (
                  <Cap
                    key={each}
                    aria-pressed={hydrated && mode === each}
                    data-ui-theme-mode={each}
                    style={{ width: 'auto' }}
                    onClick={() => choose(each)}
                  >
                    {each === 'light' ? 'Light' : 'Dark'}
                  </Cap>
                ))}
              </div>
            </Case>
          </Wall>
          <Article toc={TOC} links={uiLinks('apps/ui/app/pages/ui/themes.tsx')}>
            <Section id="tokens" title="Tokens">
              <p>
                You edit the <b>{mode}</b> values of {preset.title}. A changed one is marked, and
                the pictures above follow. A value the browser does not take is marked too, and left
                out of the export.
              </p>
              <label className="ui-radius" data-ui-theme-radius="">
                <code className="ui-token">--radius</code>
                <input
                  type="range"
                  min={RADII.min}
                  max={RADII.max}
                  step={RADII.step}
                  value={Number.parseFloat(light[RADIUS] ?? '0.625')}
                  onChange={(e) => edit(RADIUS, `${e.currentTarget.value}rem`, 'light')}
                />
                <output>{light[RADIUS]}</output>
              </label>
              <div className="ui-token-list" data-ui-theme-tokens={mode}>
                {Object.keys(preset[mode])
                  .filter((token) => token !== RADIUS)
                  .map((token) => {
                    const value = edits[mode][token] ?? preset[mode][token]
                    return (
                      <label
                        key={`${mode}-${token}`}
                        data-changed={token in edits[mode] || undefined}
                      >
                        <span>--{token}</span>
                        <i
                          className="ui-swatch"
                          style={{ background: (mode === 'light' ? light : dark)[token] }}
                        />
                        <input
                          value={value}
                          spellCheck={false}
                          aria-invalid={!valid(token, value) || undefined}
                          data-ui-token={token}
                          onChange={(e) => edit(token, e.currentTarget.value)}
                        />
                      </label>
                    )
                  })}
              </div>
              <p>
                <button
                  type="button"
                  className="u-btn"
                  disabled={!changed}
                  data-ui-theme-reset=""
                  onClick={reset}
                >
                  Undo my changes
                </button>
              </p>
            </Section>
            <Section id="more" title="More parts">
              <p>The same theme on the other looks, a menu and a switch.</p>
              <Wait shape={themeParts} pending={!hydrated}>
                <MoreParts />
              </Wait>
            </Section>
            <Section id="export" title="Export">
              <p>
                Unchanged, a preset is one command: it writes the tokens, the{' '}
                <code>@theme inline</code> mapping and the base styles into the app&apos;s
                stylesheet.
              </p>
              <Command
                command={addCommand(
                  fw.id,
                  `${origin}/r/${registryDir(fw.id)}/theme-${name}.json`,
                  tools,
                )}
                label="Theme command"
              />
              <p>
                Changed, put this block in place of the stylesheet&apos;s <code>:root</code> and{' '}
                <code>.dark</code>:
              </p>
              <div data-ui-theme-css={css}>
                <CodeBlock code={css} lang="css" name="app.css" />
              </div>
            </Section>
            <UiPager
              prev={{ href: '/ui/cli', label: 'CLI' }}
              next={{ href: '/ui/create', label: 'Create' }}
            />
          </Article>
        </div>
      )}
    </UiLayout>
  )
}
