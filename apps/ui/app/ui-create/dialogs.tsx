/** The builder's dialogs: the code to take, a theme to open, a component to find. */
import { Button } from '@hamur/ui-react/button'
import { Dialog } from '@hamur/ui-react/dialog'
import { Switch } from '@hamur/ui-react/switch'
import { Tabs } from '@hamur/ui-react/tabs'
import { useRef, useState, type ReactNode } from 'react'
import { frameworks, type FrameworkInfo } from '../../../ui-showcase/src/site'
import { Code, useCopyText } from '../components/LivePreview'
import { byBoardOrder } from '../lib/live'
import {
  MANAGERS,
  codeOf,
  cssOf,
  newAppCommand,
  parseCode,
  themeCommand,
  type Config,
  type CreateData,
  type Part,
} from '../lib/ui-create'
import { CARDS } from './cards'

export function Segments<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly (readonly [value: T, label: string])[]
  value: T | null
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="uc-segments">
      {options.map(([id, text]) => (
        <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}>
          {text}
        </button>
      ))}
    </div>
  )
}

function Window({
  title,
  open,
  onClose,
  wide,
  children,
}: {
  title: string
  open: boolean
  onClose: () => void
  wide?: boolean
  children: ReactNode
}) {
  const popup = useRef<HTMLDivElement>(null)
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="uc-scrim" />
        <Dialog.Popup
          ref={popup}
          className="uc-layer uc-window"
          data-wide={wide || undefined}
          initialFocus={() => popup.current?.querySelector<HTMLElement>('.uc-input') ?? true}
        >
          <header>
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="uc-button" data-quiet="">
              Close
            </Dialog.Close>
          </header>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Line({ text, label }: { text: string; label: string }) {
  const copy = useCopyText()
  return (
    <div className="uc-line">
      <code>{text}</code>
      <Button className="uc-button" onClick={() => void copy(text, `${label} copied`)}>
        Copy
      </Button>
    </div>
  )
}

const PARTS: [Part, string, string][] = [
  [
    'all',
    'Everything',
    'Colors, fonts, radius, style and menus. Add components from the same address to get the icons.',
  ],
  ['colors', 'Colors only', 'The color tokens and nothing else. Your components stay as they are.'],
  ['fonts', 'Fonts only', 'The heading and text fonts. Your components stay as they are.'],
]

export function CodeWindow({
  open,
  onClose,
  config,
  data,
  fw,
  onFramework,
  manager,
  onManager,
  onPointer,
}: {
  open: boolean
  onClose: () => void
  config: Config
  data: CreateData
  fw: FrameworkInfo
  onFramework: (id: string) => void
  manager: number
  onManager: (manager: number) => void
  onPointer: (on: boolean) => void
}) {
  const [tab, setTab] = useState('new')
  const [part, setPart] = useState<Part>('all')
  const copy = useCopyText()
  const command = themeCommand(config, fw.id, manager, data, 'all')
  const css = open && tab === 'css' ? cssOf(config, data) : ''
  const prompt = [
    `Use the hamur registry for this ${fw.label} app.`,
    '',
    `1. Follow ${data.origin}/ui/installation if components.json is missing.`,
    `2. Add the theme: ${command}`,
    "3. Add components from the address the theme's notes name, as the app needs them. Keep the theme tokens; do not write colors by hand.",
  ].join('\n')
  const pickers = (
    <div className="uc-pickers">
      <Segments
        label="Framework"
        options={byBoardOrder(frameworks).map((f) => [f.id as string, f.label] as const)}
        value={fw.id as string}
        onChange={onFramework}
      />
      <Segments
        label="Package manager"
        options={MANAGERS.map(([name], at) => [at, name] as const)}
        value={manager}
        onChange={onManager}
      />
    </div>
  )
  const setup = (
    <p className="uc-note">
      The command needs an app set up for the CLI: <a href="/ui/installation">Installation</a> has
      the steps for {fw.label}.
    </p>
  )
  return (
    <Window title="Get the code" open={open} onClose={onClose} wide>
      <Tabs.Root value={tab} onValueChange={(value) => setTab(String(value))}>
        <Tabs.List className="uc-tabs" aria-label="How to use it">
          {[
            ['new', 'New project'],
            ['old', 'Existing project'],
            ['css', 'CSS'],
            ['prompt', 'Prompt'],
          ].map(([value, text]) => (
            <Tabs.Tab key={value} value={value}>
              {text}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        <Tabs.Panel value="new" className="uc-panel">
          {pickers}
          <h3>1. Create the app</h3>
          <Line text={newAppCommand(fw.id, manager)} label="Command" />
          {setup}
          <h3>2. Add the theme</h3>
          <Line text={command} label="Command" />
        </Tabs.Panel>
        <Tabs.Panel value="old" className="uc-panel">
          {pickers}
          <Segments
            label="What to add"
            options={PARTS.map(([id, text]) => [id, text] as const)}
            value={part}
            onChange={setPart}
          />
          <p className="uc-note">{PARTS.find(([id]) => id === part)![2]}</p>
          <Line text={themeCommand(config, fw.id, manager, data, part)} label="Command" />
          {setup}
        </Tabs.Panel>
        <Tabs.Panel value="css" className="uc-panel">
          <div className="uc-panel-head">
            <p className="uc-note">The same theme as a stylesheet, to paste into your app.</p>
            <Button className="uc-button" onClick={() => void copy(css, 'CSS copied')}>
              Copy CSS
            </Button>
          </div>
          <div className="uc-source">
            <Code code={css} lang="css" />
          </div>
        </Tabs.Panel>
        <Tabs.Panel value="prompt" className="uc-panel">
          {pickers}
          <div className="uc-panel-head">
            <p className="uc-note">For a coding agent in your project.</p>
            <Button className="uc-button" onClick={() => void copy(prompt, 'Prompt copied')}>
              Copy prompt
            </Button>
          </div>
          <pre className="uc-source">{prompt}</pre>
        </Tabs.Panel>
      </Tabs.Root>
      <footer>
        <label className="uc-switch">
          <Switch.Root checked={config.pointer === 1} onCheckedChange={onPointer}>
            <Switch.Thumb />
          </Switch.Root>
          Pointer cursor on buttons
        </label>
        <Line text={`${data.origin}/ui/create?c=${codeOf(config)}`} label="Link" />
      </footer>
    </Window>
  )
}

export function OpenWindow({
  open,
  onClose,
  onPick,
}: {
  open: boolean
  onClose: () => void
  onPick: (config: Config) => void
}) {
  const [text, setText] = useState('')
  const config = parseCode(text)
  const bad = text.trim() !== '' && !config
  return (
    <Window title="Open a theme" open={open} onClose={onClose}>
      <form
        className="uc-panel"
        onSubmit={(event) => {
          event.preventDefault()
          if (!config) return
          setText('')
          onPick(config)
        }}
      >
        <label htmlFor="uc-open">A code, a link or a command</label>
        <input
          id="uc-open"
          className="uc-input"
          value={text}
          spellCheck={false}
          autoComplete="off"
          placeholder="a00030002000"
          aria-invalid={bad || undefined}
          aria-describedby="uc-open-note"
          onChange={(event) => setText(event.currentTarget.value)}
        />
        <p id="uc-open-note" className="uc-note" data-bad={bad || undefined}>
          {bad
            ? 'There is no theme code in this text.'
            : 'The code is under the choices in the sidebar.'}
        </p>
        <Button type="submit" className="uc-button" data-primary="" disabled={!config}>
          Open the theme
        </Button>
      </form>
    </Window>
  )
}

const title = (name: string) => {
  const text = name.replaceAll('-', ' ')
  return text[0].toUpperCase() + text.slice(1)
}
const SHOWN = [...new Set(CARDS.flatMap(({ names }) => names))].toSorted()

export function FindWindow({
  open,
  onClose,
  onPick,
}: {
  open: boolean
  onClose: () => void
  onPick: (name: string) => void
}) {
  const [text, setText] = useState('')
  const found = SHOWN.filter((name) =>
    title(name).toLowerCase().includes(text.trim().toLowerCase()),
  )
  return (
    <Window title="Find a component" open={open} onClose={onClose}>
      <form
        className="uc-panel"
        onSubmit={(event) => {
          event.preventDefault()
          if (!found[0]) return
          setText('')
          onPick(found[0])
        }}
      >
        <input
          className="uc-input"
          value={text}
          aria-label="Component"
          autoComplete="off"
          placeholder="Button, calendar, tree"
          onChange={(event) => setText(event.currentTarget.value)}
        />
        <p role="status" className="uc-note">
          {found.length
            ? `${found.length} on the cards of this page`
            : 'None on this page. All components has the rest.'}
        </p>
        <ul className="uc-found">
          {found.map((name) => (
            <li key={name}>
              <button
                type="button"
                onClick={() => {
                  setText('')
                  onPick(name)
                }}
              >
                {title(name)}
              </button>
            </li>
          ))}
        </ul>
        <a href="/ui/components">All components</a>
      </form>
    </Window>
  )
}
