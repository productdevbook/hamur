/**
 * The styled layer's first page (`/ui`, and `/ui/introduction`, its older address): the same parts
 * bare, with their cap on, and as the file the CLI writes into the app; then what an app copies,
 * the base colors, the parts by group, and the credit. Its numbers come from the registry.
 */
import { Menu } from '@hamur/ui-react/menu'
import { Slider } from '@hamur/ui-react/slider'
import { Switch } from '@hamur/ui-react/switch'
import { useRef, useState } from 'react'
import { frameworks, type FrameworkInfo } from '../../../ui-showcase/src/shared'
import { byBoardOrder, named } from '../lib/live'
import { later } from '../lib/later'
import { styledStart } from '../lib/shapes/start'
import { useShortcuts } from '../lib/shortcuts'
import { useTheme } from '../lib/theme'
import {
  countWord,
  landsAt,
  langOf,
  type ProofTools,
  type ShownItem,
  type ThemePreset,
  type UiItem,
} from '../lib/ui-code'
import { DOCS_ONLY, POINTERS, UI_GROUPS, titleOf } from '../lib/ui-plan'
import { Invite } from '../ui-themes/Invite'
import { PresetCaps } from '../ui-themes/PresetCaps'
import { presetStyle } from '../ui-themes/tokens'
import { Cap } from './Cap'
import { Case, CodeBlock, Command, Section, Wall } from './parts'
import { Article, type TocItem } from './Shell'
import { SwitchDrawing } from './SwitchDrawing'
import { Wait } from './Wait'
import { UiLayout, UiPager, addCommand, registryDir, uiLinks } from './UiLayout'

const StyledParts = later(() => import('./UiStartStyled'))

const TOC: TocItem[] = [
  { id: 'what', label: 'What you copy' },
  { id: 'color', label: 'Color all of it' },
  { id: 'components', label: 'The parts' },
  { id: 'shadcn', label: 'shadcn/ui' },
  { id: 'credit', label: 'Credit' },
]

const STEPS = [
  { id: 'bare', label: 'Bare', text: 'The npm package. It works, and it has no look.' },
  {
    id: 'kit',
    label: 'Cap on',
    text: 'The styled layer: the same parts, with Tailwind CSS classes.',
  },
  { id: 'file', label: 'Yours', text: 'The CLI writes that file into your app. Edit it.' },
] as const

type StepId = (typeof STEPS)[number]['id']

export function UiStart({
  items,
  origin,
  tools,
  switchItem,
  presets,
  notice,
}: {
  items: UiItem[]
  origin: string
  tools: ProofTools
  /** The Switch's files, the example of a copied one. */
  switchItem: Partial<Record<string, ShownItem>>
  presets: ThemePreset[]
  notice: string
}) {
  const [step, setStep] = useState<StepId>('bare')
  const board = useRef<HTMLDivElement>(null)
  useShortcuts(board, (key) => {
    const next = STEPS[Number(key) - 1]
    if (next) setStep(next.id)
    return !!next
  })
  return (
    <UiLayout counterpart="/">
      {(fw) => (
        <>
          <div className="ui-start">
            <Wall
              title="Copy it, then own it"
              lead={
                <>
                  {items.length} styled components on the same headless parts, in{' '}
                  {byBoardOrder(frameworks)
                    .map((f) => f.label)
                    .join(', ')
                    .replace(/, ([^,]+)$/, ' and $1')}
                  .
                  <span className="ui-acts">
                    <a href="/ui/installation" className="u-btn" data-variant="primary">
                      Install
                    </a>
                    <a href="/ui/create" className="u-btn" data-size="lg">
                      Make a theme
                    </a>
                  </span>
                </>
              }
            >
              <SwitchDrawing
                cap={step === 'bare' ? 'bare' : 'kit'}
                look="Styled layer"
                work="npm package"
                label="A key taken apart: the cap is the styled layer, the switch under it is the npm package"
              />
              <div className="ui-screen" data-ui-landing-step={step}>
                {step === 'bare' && <BareParts />}
                {step === 'kit' && (
                  <Wait shape={styledStart}>
                    <StyledParts fw={fw} />
                  </Wait>
                )}
                {step === 'file' && <OwnFile fw={fw} item={switchItem[fw.id]} />}
              </div>
              <Case
                join
                ref={board}
                className="ui-story-keys"
                role="group"
                aria-label="From headless to styled"
              >
                {STEPS.map(({ id, label, text }, i) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={step === id}
                    data-ui-landing-key={id}
                    onClick={() => setStep(id)}
                  >
                    <Cap size={52} data-key={String(i + 1)} lit={step === id}>
                      {String(i + 1)}
                    </Cap>
                    <span>
                      <b>{label}</b> {text}
                    </span>
                  </button>
                ))}
              </Case>
            </Wall>
          </div>
          <Article toc={TOC} links={uiLinks('apps/ui/app/components/UiStart.tsx')}>
            <WhatYouCopy fw={fw} origin={origin} tools={tools} />
            <Colors presets={presets} />
            <Parts fw={fw} items={items} />
            <Section id="shadcn" title="shadcn/ui">
              <p>
                The components, their file names, variants and theme tokens follow shadcn/ui, its
                Base UI style in particular, so an app that ran <code>shadcn init</code> renders
                them unchanged and its CLI installs them. A SvelteKit app uses shadcn-svelte&apos;s
                CLI. See <a href="/ui/installation">Installation</a>.
              </p>
              <p>This project is not affiliated with or endorsed by shadcn or MUI.</p>
            </Section>
            <Section id="credit" title="Credit">
              <p>
                The styled layer is MIT licensed and a port of{' '}
                <a href="https://github.com/mui/base-ui" rel="noreferrer">
                  Base UI
                </a>
                , and its token names and values, class strings and component names are adapted from{' '}
                <a href="https://github.com/shadcn-ui/ui" rel="noreferrer">
                  shadcn/ui
                </a>
                , MIT licensed too.
              </p>
              <details className="u-details">
                <summary>The full notice</summary>
                <pre className="ui-notice" data-ui-notice="" tabIndex={0}>
                  {named(notice)}
                </pre>
              </details>
            </Section>
            <UiPager next={{ href: '/ui/installation', label: 'Installation' }} />
          </Article>
        </>
      )}
    </UiLayout>
  )
}

/** The package's parts with no stylesheet: dashes show where each one is. */
function BareParts() {
  return (
    <div className="cp-mount ui-bare">
      <label>
        <Switch.Root defaultChecked>
          <Switch.Thumb />
        </Switch.Root>
        Email me
      </label>
      <Slider.Root defaultValue={40} className="ui-bare-slider">
        <Slider.Label>Text size</Slider.Label>
        <Slider.Value />
        <Slider.Control>
          <Slider.Track className="ui-bare-track">
            <Slider.Indicator />
            <Slider.Thumb className="ui-bare-thumb" />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
      <Menu.Root modal={false}>
        <Menu.Trigger className="ui-bare-button">Options</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner sideOffset={6} align="start" className="ds-layer">
            <Menu.Popup className="ui-bare-menu">
              <Menu.Item>Rename</Menu.Item>
              <Menu.Item>Duplicate</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </div>
  )
}

function OwnFile({ fw, item }: { fw: FrameworkInfo; item: ShownItem | undefined }) {
  const file = item?.files.toSorted((a, b) => b.content.length - a.content.length)[0]
  return file ? (
    <CodeBlock
      code={named(file.content)}
      lang={langOf(file.target)}
      name={landsAt(file.target, fw.id)}
    />
  ) : null
}

function WhatYouCopy({
  fw,
  origin,
  tools,
}: {
  fw: FrameworkInfo
  origin: string
  tools: ProofTools
}) {
  return (
    <Section id="what" title="What you copy">
      <p>
        Behavior lives in the npm package of your framework: focus, keyboard, ARIA, state and
        positioning. The styled layer adds only markup and classes. Each component is a small file
        per part that renders a headless part with Tailwind CSS classes and a <code>data-slot</code>
        .
      </p>
      <div className="ui-two">
        <div>
          <h3>The package</h3>
          <Command command={named(`npm update @hamur/ui-${fw.id}`)} label="Update command" />
          <p>An update to behavior arrives with npm.</p>
        </div>
        <div>
          <h3>Your file</h3>
          <Command
            command={addCommand(fw.id, `${origin}/r/${registryDir(fw.id)}/button.json`, tools)}
            label="Add command"
          />
          <p>
            Every file names its item and version in a comment, so the version you started from is
            known after you edit it.
          </p>
        </div>
      </div>
    </Section>
  )
}

function Colors({ presets }: { presets: ThemePreset[] }) {
  const [name, setName] = useState(presets[0].name)
  const [theme] = useTheme()
  const preset = presets.find((p) => p.name === name) ?? presets[0]
  return (
    <Section id="color" title="Color all of it">
      <p>
        The classes name tokens, not colors, so one theme changes every part.{' '}
        {countWord(presets.length)} base colors come ready. Press one.
      </p>
      <div className="ui-colors">
        <Invite style={presetStyle(preset, theme)} />
        <Case>
          <PresetCaps presets={presets} value={name} onChange={setName} />
        </Case>
      </div>
      <p>
        All the tokens are in <a href="/ui/theming">Theming</a>.
      </p>
    </Section>
  )
}

function Parts({ fw, items }: { fw: FrameworkInfo; items: UiItem[] }) {
  const byName = new Map(items.map((item) => [item.name, item]))
  const planned = new Set(UI_GROUPS.flatMap((g) => g.items))
  const more = items.filter((item) => !planned.has(item.name)).map((item) => item.name)
  const groups = [...UI_GROUPS, ...(more.length ? [{ name: 'More', items: more }] : [])]
  const linkOf = (name: string) => {
    const item = byName.get(name)
    const href = `/ui/components/${name}`
    if (item)
      return (
        <a href={href} data-ui-item={name} data-ready={item.ready.includes(fw.id) || undefined}>
          {item.title}
        </a>
      )
    if (POINTERS[name])
      return (
        <a href={href} data-ui-pointer={name}>
          {titleOf(name)}
        </a>
      )
    if (DOCS_ONLY.has(name))
      return (
        <a href={href} data-ui-docs-only={name}>
          {titleOf(name)}
        </a>
      )
    return (
      <span className="u-muted" data-ui-soon={name}>
        {titleOf(name)} (soon)
      </span>
    )
  }
  return (
    <Section id="components" title="The parts">
      <ul className="ui-groups">
        {groups.map((g) => (
          <li key={g.name}>
            <b>
              {g.name}{' '}
              <span className="u-muted">{g.items.filter((name) => byName.has(name)).length}</span>
            </b>
            <p>
              {g.items.map((name, i) => (
                <span key={name}>
                  {i > 0 && ', '}
                  {linkOf(name)}
                </span>
              ))}
            </p>
          </li>
        ))}
      </ul>
      <p>
        Ready in{' '}
        {byBoardOrder(frameworks).map((f, i) => (
          <span key={f.id}>
            {i > 0 && ', '}
            <a href={`/ui/components?framework=${f.id}`} data-ui-landing-framework={f.id}>
              {f.label}
            </a>{' '}
            ({items.filter((item) => item.ready.includes(f.id)).length})
          </span>
        ))}
        .
      </p>
    </Section>
  )
}
