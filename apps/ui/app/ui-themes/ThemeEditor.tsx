/**
 * `/ui/themes`'s editor and previews (BN-318, 10 · Docs). Every control is the styled layer's own
 * React component (07 · Stack, dogfood): Select for the preset, Tabs for the mode, an Input per
 * token, Slider for the radius. The previews are the layer's components on a `.ui-surface`.
 *
 * Live edits: the site renames the theme's tokens `--ui-*` and its dark mode is
 * `:root[data-theme='dark']` (`lib/ui-vite.ts`, `fitToSite`). A `<style>` here sets every token of
 * the chosen preset, edits applied, on `:root:root` and `:root:root[data-theme='dark']`, which
 * outrank the compiled `:root` and `:root[data-theme='dark']`, so the previews and their portalled
 * popups (Select, Dialog) read the edits. Chart's `--chart-N` follow, as the surface maps them to
 * `--ui-chart-N`. The `<style>` goes with the page.
 */
import { VisAxis, VisGroupedBar } from '@unovis/react'
import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ChartContainer, type ChartConfig } from '@/components/ui/chart'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Code, useCopyText } from '../components/LivePreview'
import { Command } from '../components/UiLayout'
import { useTheme } from '../lib/theme'

type Mode = 'light' | 'dark'
type Tokens = Record<string, string>

/** A `theme-<name>` item's tokens (`lib/ui-registry.server.ts`, `themePresets`). */
export interface Preset {
  name: string
  title: string
  light: Tokens
  dark: Tokens
}

const RADIUS = 'radius'
const RADII = { min: 0, max: 1.5, step: 0.125 }

/** Whether the browser takes the value for the token (a colour, or a length for the radius). */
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

const declarations = (tokens: Tokens, prefix: string) =>
  Object.entries(tokens).map(([name, value]) => `--${prefix}${name}: ${value};`)

/** The block a reader pastes over the theme's `:root` and `.dark` (shadcn's token names). */
export function exportedCss(light: Tokens, dark: Tokens) {
  const block = (selector: string, tokens: Tokens) =>
    `${selector} {\n${declarations(tokens, '')
      .map((line) => `  ${line}`)
      .join('\n')}\n}`
  return `${block(':root', light)}\n\n${block('.dark', dark)}\n`
}

/** The same tokens under the site's names (`--ui-*`, `[data-theme='dark']`), for the previews. */
function liveCss(light: Tokens, dark: Tokens) {
  return [
    `:root:root { ${declarations(light, 'ui-').join(' ')} }`,
    `:root:root[data-theme='dark'] { ${declarations(dark, 'ui-').join(' ')} }`,
  ].join('\n')
}

export function ThemeEditor({
  presets,
  commandOf,
}: {
  presets: Preset[]
  /** The `npx shadcn add` command of a preset, in the page's framework. */
  commandOf: (name: string) => string
}) {
  const [name, setName] = useState(presets[0]?.name ?? 'neutral')
  const [edits, setEdits] = useState<Record<Mode, Tokens>>({ light: {}, dark: {} })
  const [theme, toggleTheme] = useTheme()
  const mode: Mode = theme
  const preset = presets.find((p) => p.name === name) ?? presets[0]
  const light = useMemo(() => merged(preset.light, edits.light), [preset, edits.light])
  const dark = useMemo(() => merged(preset.dark, edits.dark), [preset, edits.dark])
  const css = exportedCss(light, dark)
  const copy = useCopyText()
  const items = presets.map((p) => ({ label: p.title, value: p.name }))
  const shown = mode === 'light' ? preset.light : preset.dark
  const radius = Number.parseFloat(light[RADIUS] ?? '0.625')

  const edit = (token: string, value: string, where: Mode = mode) =>
    setEdits((current) => ({ ...current, [where]: { ...current[where], [token]: value } }))

  return (
    <div className="ui-themes" data-ui-themes={name}>
      <style data-ui-theme-live="">{liveCss(light, dark)}</style>

      <div className="ui-surface ui-themes-bar mb-4 flex flex-wrap items-end gap-4 rounded-xl border border-border p-4">
        <div className="grid gap-2">
          <Label id="ui-theme-preset-label">Preset</Label>
          <Select
            items={items}
            value={name}
            onValueChange={(value) => {
              if (typeof value !== 'string') return
              setName(value)
              setEdits({ light: {}, dark: {} })
            }}
          >
            <SelectTrigger
              className="w-40"
              aria-labelledby="ui-theme-preset-label"
              data-ui-theme-preset=""
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {items.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label id="ui-theme-mode-label">Editing</Label>
          {/* The mode is the site's own theme, so the previews show the values being edited. */}
          <Tabs
            value={mode}
            onValueChange={(value) => {
              if (value !== mode) toggleTheme()
            }}
          >
            <TabsList aria-labelledby="ui-theme-mode-label">
              <TabsTrigger value="light" data-ui-theme-mode="light">
                Light
              </TabsTrigger>
              <TabsTrigger value="dark" data-ui-theme-mode="dark">
                Dark
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <div className="grid min-w-48 flex-1 gap-2">
          <Label id="ui-theme-radius-label">Radius · {light[RADIUS]}</Label>
          <Slider
            value={[radius]}
            min={RADII.min}
            max={RADII.max}
            step={RADII.step}
            aria-labelledby="ui-theme-radius-label"
            data-ui-theme-radius=""
            onValueChange={(value) => {
              const next = Array.isArray(value) ? value[0] : value
              edit(RADIUS, `${next}rem`, 'light')
            }}
          />
        </div>
        <Button
          variant="outline"
          onClick={() => setEdits({ light: {}, dark: {} })}
          data-ui-theme-reset=""
        >
          Reset
        </Button>
      </div>

      <Previews />

      <h2 id="tokens" className="u-h2">
        Tokens
      </h2>
      <p className="u-p">
        The {mode} values of {preset.title}. A change shows at once in the previews above; a value
        the browser does not take as a colour is marked and left out of the export.
      </p>
      <div
        className="ui-surface ui-themes-tokens grid gap-x-6 gap-y-3 rounded-xl border border-border p-4 sm:grid-cols-2 xl:grid-cols-3"
        data-ui-theme-tokens={mode}
      >
        {Object.keys(shown)
          .filter((token) => token !== RADIUS)
          .map((token) => {
            const value = edits[mode][token] ?? shown[token]
            const id = `ui-token-${mode}-${token}`
            return (
              <div key={`${mode}-${token}`} className="grid gap-1.5">
                <Label htmlFor={id} className="font-mono text-xs">
                  --{token}
                </Label>
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-8 shrink-0 rounded-md border border-border"
                    style={{ background: `var(--ui-${token})` }}
                  />
                  <Input
                    id={id}
                    value={value}
                    spellCheck={false}
                    className="font-mono text-xs"
                    aria-invalid={!valid(token, value) || undefined}
                    data-ui-token={token}
                    onChange={(event) => edit(token, event.currentTarget.value)}
                  />
                </div>
              </div>
            )
          })}
      </div>

      <h2 id="export" className="u-h2">
        Export
      </h2>
      <p className="u-p">
        Add the preset with the CLI, which writes its tokens, the <code>@theme inline</code> mapping
        and the base styles into the app's stylesheet:
      </p>
      <Command command={commandOf(name)} label="Theme command" />
      <p className="u-p">
        Then put this block in place of the stylesheet's <code>:root</code> and <code>.dark</code>{' '}
        (or after them), to keep the edits:
      </p>
      <div className="u-box" data-ui-theme-css={css}>
        <div className="u-row ui-themes-copy">
          <Button variant="ghost" size="sm" onClick={() => void copy(css, 'CSS copied')}>
            Copy CSS
          </Button>
        </div>
        <Code code={css} lang="css" />
      </div>
    </div>
  )
}

const frameworks = [
  { label: 'React', value: 'react' },
  { label: 'Vue', value: 'vue' },
  { label: 'Svelte', value: 'svelte' },
  { label: 'Angular', value: 'angular' },
  { label: 'Solid', value: 'solid' },
]

type Datum = { month: string; desktop: number; mobile: number; tablet: number }
const data: Datum[] = [
  { month: 'January', desktop: 186, mobile: 80, tablet: 42 },
  { month: 'February', desktop: 305, mobile: 200, tablet: 96 },
  { month: 'March', desktop: 237, mobile: 120, tablet: 64 },
  { month: 'April', desktop: 73, mobile: 190, tablet: 88 },
  { month: 'May', desktop: 209, mobile: 130, tablet: 70 },
  { month: 'June', desktop: 214, mobile: 140, tablet: 102 },
]
const config = {
  desktop: { label: 'Desktop', color: 'var(--chart-1)' },
  mobile: { label: 'Mobile', color: 'var(--chart-2)' },
  tablet: { label: 'Tablet', color: 'var(--chart-3)' },
} satisfies ChartConfig

/** The previews: a few cards of the built components, read through the live tokens. */
function Previews() {
  return (
    <div
      className="ui-surface ui-themes-preview grid gap-4 rounded-xl border border-border p-4 sm:grid-cols-2"
      data-ui-theme-preview=""
    >
      <Card>
        <CardHeader>
          <CardTitle>Create project</CardTitle>
          <CardDescription>Deploy a new project in one click.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="ui-themes-name">Name</Label>
            <Input id="ui-themes-name" placeholder="Name of your project" />
          </div>
          <div className="grid gap-2">
            <Label id="ui-themes-fw-label">Framework</Label>
            <Select items={frameworks} defaultValue="react">
              <SelectTrigger
                className="w-full"
                aria-labelledby="ui-themes-fw-label"
                data-ui-theme-select=""
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {frameworks.map((fw) => (
                    <SelectItem key={fw.value} value={fw.value}>
                      {fw.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          <Label className="flex items-center gap-2">
            <Switch defaultChecked />
            Deploy on push
          </Label>
        </CardContent>
        <CardFooter className="justify-between">
          <Button variant="outline">Cancel</Button>
          <Button data-ui-theme-primary="">Deploy</Button>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Buttons and badges</CardTitle>
          <CardDescription>Every variant reads the theme.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap gap-2">
            <Button>Default</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive">Destructive</Button>
            <Button variant="link">Link</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge>Badge</Badge>
            <Badge variant="secondary">Secondary</Badge>
            <Badge variant="outline">Outline</Badge>
            <Badge variant="destructive">Destructive</Badge>
          </div>
          <Label className="flex items-center gap-2">
            <Checkbox defaultChecked />
            Accept the terms
          </Label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Dialog</CardTitle>
          <CardDescription>The popup takes --popover and --popover-foreground.</CardDescription>
        </CardHeader>
        <CardContent>
          <Dialog>
            <DialogTrigger render={<Button variant="outline" />} data-ui-theme-dialog="">
              Open dialog
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Rename project</DialogTitle>
                <DialogDescription>
                  The new name shows everywhere the project is listed.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
                <Button>Save</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Visitors</CardTitle>
          <CardDescription>--chart-1 to --chart-3, January to June.</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={config} data={data} index="month" className="min-h-40 w-full">
            <VisGroupedBar
              x={(_: Datum, i: number) => i}
              y={[(d: Datum) => d.desktop, (d: Datum) => d.mobile, (d: Datum) => d.tablet]}
              color={['var(--color-desktop)', 'var(--color-mobile)', 'var(--color-tablet)']}
            />
            <VisAxis
              type="x"
              tickValues={data.map((_, i) => i)}
              tickFormat={(i: number | Date) => data[Number(i)].month.slice(0, 3)}
            />
            <VisAxis type="y" />
          </ChartContainer>
        </CardContent>
      </Card>
    </div>
  )
}
