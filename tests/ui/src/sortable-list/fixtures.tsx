import * as React from 'react'
import * as SortableListModule from '@base-ui/react/sortable-list'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Dialog } from '@base-ui/react/dialog'
import { Field } from '@base-ui/react/field'
import { afterAll, beforeAll } from 'vitest'
import { act, screen } from '@mui/internal-test-utils'
import { cssVariable } from '../neutral/timing'
import {
  MOUSE,
  SECOND,
  TOUCH,
  centreOf,
  focus,
  keyDown,
  press,
  pressKey,
  realWait,
  settle,
  stubPointerCapture,
  tick,
  touchMove,
} from '../scheduler/fixtures'
import {
  afterTasks,
  createEntriesSpy,
  entries,
  recordCaptureKeydown,
  resetForm,
} from '../transfer-list/fixtures'

export { perform, reasons, useWarningClock, values } from '../neutral/timing'
export {
  MOUSE,
  SECOND,
  TOUCH,
  afterTasks,
  centreOf,
  createEntriesSpy,
  entries,
  focus,
  keyDown,
  press,
  pressKey,
  realWait,
  recordCaptureKeydown,
  resetForm,
  settle,
  stubPointerCapture,
  tick,
  touchMove,
}

/**
 * Shared by the Sortable List suite. Upstream has no sortable list: decision 72
 * (`docs/design/log/sortable-list.md`: the 79 rows, the API and the neutral suite plan) is the
 * spec.
 *
 * The module is read through its namespace: an adapter without the port gets the unported stub,
 * which has no `SortableList`, and the suite skips (`ported`) instead of failing to link.
 *
 * Test ids: `root`, `list`, `field-label`, `item-<name>`, `text-<name>`, `handle-<name>`,
 * `move-<name>-<to>`, and `input-<name>`, `link-<name>`, ... for the controls of `rich` Items,
 * each followed by the fixture's `suffix`. The status region is the Root's own `role="status"`
 * child, the hidden inputs its own `input[type="hidden"]` children.
 */
export const SortableList = (SortableListModule as Record<string, any>).SortableList
export const ported = SortableList != null

export const APPLES = 'Apples'
export const BANANAS = 'Bananas'
export const CHERRIES = 'Cherries'
export const DATES = 'Dates'
export const ELDERBERRIES = 'Elderberries'
export const FIGS = 'Figs'
export const GRAPES = 'Grapes'
export const HONEYDEW = 'Honeydew'
export const KIWIS = 'Kiwis'

export const FRUITS = [APPLES, BANANAS, CHERRIES, DATES, ELDERBERRIES]
export const REVERSED = FRUITS.map((_, index) => FRUITS[FRUITS.length - 1 - index])
export const NINE = [...FRUITS, FIGS, GRAPES, HONEYDEW, KIWIS]

export const ITEM_SIZE = 40
export const GAP = 8
export const PITCH = ITEM_SIZE + GAP
export const COLUMN_PITCH = 100 + GAP

export const DEFAULT_LABELS = {
  handle: 'Reorder {name}',
  instructions:
    'Press Space or Enter to pick up, move with the arrow keys, then press Space or Enter to drop or Escape to cancel. Alt with Up or Down Arrow moves one place.',
  pickedUp: '{name} picked up, position {position} of {count}',
  step: '{name}, position {position} of {count}',
  dropped: '{name} dropped, position {position} of {count}',
  canceled: 'Move canceled, {name} back at position {position} of {count}',
  moved: '{name} moved to position {position} of {count}',
  moveUp: 'Move {name} up',
  moveDown: 'Move {name} down',
  moveLeft: 'Move {name} left',
  moveRight: 'Move {name} right',
  moveToStart: 'Move {name} to start',
  moveToEnd: 'Move {name} to end',
}

type LabelKey = keyof typeof DEFAULT_LABELS

/** A default label filled in the way the layer fills it: `{name}`, `{position}`, `{count}`. */
export function say(
  key: LabelKey,
  values: { name: string; position?: number; count?: number } = { name: '' },
) {
  return DEFAULT_LABELS[key]
    .replace('{name}', values.name)
    .replace('{position}', String(values.position ?? ''))
    .replace('{count}', String(values.count ?? ''))
}

export const pickedUp = (name: string, position: number, count = 5) =>
  say('pickedUp', { name, position, count })
export const step = (name: string, position: number, count = 5) =>
  say('step', { name, position, count })
export const dropped = (name: string, position: number, count = 5) =>
  say('dropped', { name, position, count })
export const canceled = (name: string, position: number, count = 5) =>
  say('canceled', { name, position, count })
export const moved = (name: string, position: number, count = 5) =>
  say('moved', { name, position, count })

export const slug = (name: string) => name.toLowerCase().replace(/\s+/g, '-')

export interface ObjectItem {
  id: string
  name: string
}

export const OBJECTS: ObjectItem[] = FRUITS.map((name) => ({ id: slug(name), name }))

export const labelOf = (item: unknown) =>
  typeof item === 'string' ? item : String((item as { name?: unknown }).name ?? item)

const CSS = `
.sl-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: ${GAP}px; width: 240px; }
.sl-list[data-orientation="horizontal"] { flex-direction: row; width: auto; }
.sl-list[data-orientation="grid"] { display: grid; grid-template-columns: repeat(3, 100px); width: auto; }
.sl-item { box-sizing: border-box; height: ${ITEM_SIZE}px; flex: none; display: flex; align-items: center; gap: 2px; margin: 0; padding: 0 4px; transform: translate(var(--sortable-item-translate-x, 0px), var(--sortable-item-translate-y, 0px)); }
.sl-list[data-orientation="horizontal"] .sl-item, .sl-list[data-orientation="grid"] .sl-item { width: 100px; }
.sl-item.sl-rich { height: auto; min-height: ${ITEM_SIZE}px; flex-wrap: wrap; }
.sl-handle, .sl-move { box-sizing: border-box; width: 24px; height: 24px; padding: 0; flex: none; }
.sl-text { flex: 1 1 auto; min-width: 0; overflow: hidden; }
.sl-scroll { height: 200px; overflow-y: auto; }
`

/**
 * Layout for the Chromium tests: sizes, the gap, and the transform the docs write for the
 * preview variables. A stylesheet in the document's head, not a rendered node, which Svelte's test
 * tree would hydrate with comments inside it.
 */
export function useFixtureStyles() {
  let sheet: HTMLStyleElement | null = null
  beforeAll(() => {
    sheet = document.createElement('style')
    sheet.textContent = CSS
    document.head.appendChild(sheet)
  })
  afterAll(() => {
    sheet?.remove()
  })
}

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 10 10" width="10" height="10">
      <path d="M0 5h10" />
    </svg>
  )
}

export type Buttons = 'previous-next' | 'first-last' | 'all' | 'none'

export interface FixtureProps {
  rootProps?: Record<string, any>
  listProps?: Record<string, any>
  items?: readonly unknown[]
  defaultValue?: readonly unknown[]
  orientation?: 'vertical' | 'horizontal' | 'grid'
  handles?: boolean
  buttons?: Buttons
  handleText?: string
  itemProps?: (item: unknown, index: number) => Record<string, any>
  handleProps?: (item: unknown) => Record<string, any>
  moveProps?: (item: unknown, to: string) => Record<string, any>
  itemStyle?: (item: unknown, index: number) => Record<string, any> | undefined
  rich?: boolean
  naming?: 'field' | 'none'
  fieldProps?: Record<string, any>
  form?: boolean
  onSubmit?: (event: any) => unknown
  suffix?: string
  bare?: boolean
  extra?: (item: unknown) => React.ReactNode
  extraItem?: unknown
  keyByIndex?: boolean
  staticOrder?: 'reversed'
  outsideHandle?: boolean
  outsideMoveButton?: boolean
}

function ItemControls(props: { name: string; suffix: string }) {
  const { name, suffix } = props
  const id = (kind: string) => `${kind}-${slug(name)}${suffix}`
  return (
    <React.Fragment>
      <input data-testid={id('input')} aria-label={`Note for ${name}`} style={{ width: '40px' }} />
      <textarea
        data-testid={id('textarea')}
        aria-label={`Comment for ${name}`}
        style={{ width: '40px', height: '16px' }}
      />
      <select data-testid={id('select')} aria-label={`Size of ${name}`} style={{ width: '40px' }}>
        <option>s</option>
      </select>
      <a data-testid={id('link')} href={`#${slug(name)}`}>
        link
      </a>
      <label data-testid={id('label')}>label</label>
      <button type="button" data-testid={id('button')}>
        go
      </button>
      <span
        data-testid={id('editable')}
        contentEditable
        suppressContentEditableWarning
        style={{ display: 'inline-block', minWidth: '24px' }}
      >
        edit
      </span>
      <span
        data-testid={id('ignored')}
        data-sortable-list-ignore
        style={{ display: 'inline-block' }}
      >
        skip
      </span>
    </React.Fragment>
  )
}

export function SortableFixture(props: FixtureProps) {
  const {
    rootProps = {},
    listProps = {},
    items = FRUITS,
    defaultValue,
    orientation,
    handles = true,
    buttons = 'previous-next',
    handleText,
    itemProps,
    handleProps,
    moveProps,
    itemStyle,
    rich = false,
    naming = 'field',
    fieldProps = {},
    form = false,
    onSubmit,
    suffix = '',
    bare = false,
    extra,
    extraItem,
    keyByIndex = false,
    staticOrder,
    outsideHandle = false,
    outsideMoveButton = false,
  } = props

  const id = (kind: string, name: string) => `${kind}-${slug(name)}${suffix}`
  const targets: string[] =
    buttons === 'previous-next'
      ? ['previous', 'next']
      : buttons === 'first-last'
        ? ['first', 'last']
        : buttons === 'all'
          ? ['first', 'previous', 'next', 'last']
          : []

  const renderItem = (item: unknown, index: number) => {
    const name = labelOf(item)
    const { className, style, ...own } = itemProps?.(item, index) ?? {}
    const sizing = itemStyle?.(item, index)
    return (
      <SortableList.Item
        key={keyByIndex ? `${index}-${slug(name)}` : slug(name)}
        value={item}
        data-testid={id('item', name)}
        data-name={name}
        data-child-index={index}
        className={className ?? (rich ? 'sl-item sl-rich' : 'sl-item')}
        style={sizing ? { ...sizing, ...style } : style}
        {...own}
      >
        {handles ? (
          <SortableList.Handle
            data-testid={id('handle', name)}
            className="sl-handle"
            {...(handleProps?.(item) ?? {})}
          >
            {handleText ?? <ArrowIcon />}
          </SortableList.Handle>
        ) : null}
        <span data-testid={id('text', name)} className="sl-text">
          {name}
        </span>
        {rich ? <ItemControls name={name} suffix={suffix} /> : null}
        {targets.map((to) => (
          <SortableList.MoveButton
            key={to}
            to={to}
            data-testid={`move-${slug(name)}-${to}${suffix}`}
            className="sl-move"
            {...(moveProps?.(item, to) ?? {})}
          >
            <ArrowIcon />
          </SortableList.MoveButton>
        ))}
        {extra?.(item)}
      </SortableList.Item>
    )
  }

  const reversedItems = items.map((_, index) => items[items.length - 1 - index])
  const listChildren =
    staticOrder === 'reversed'
      ? reversedItems.map(renderItem)
      : (item: unknown, index: number) => {
          const node = renderItem(item, index)
          if (extraItem === undefined || index !== (defaultValue ?? items).length - 1) {
            return node
          }
          return (
            <React.Fragment key={`group-${index}`}>
              {node}
              <SortableList.Item
                value={extraItem}
                data-testid={id('item', labelOf(extraItem))}
                className="sl-item"
              >
                {labelOf(extraItem)}
              </SortableList.Item>
            </React.Fragment>
          )
        }

  const { style: ownListStyle, ...restListProps } = listProps
  const sortable = (
    <SortableList.Root
      data-testid={`root${suffix}`}
      name="fruits"
      {...(orientation ? { orientation } : {})}
      {...(rootProps.value === undefined ? { defaultValue: defaultValue ?? items } : {})}
      {...rootProps}
    >
      <SortableList.List
        data-testid={`list${suffix}`}
        className="sl-list"
        style={ownListStyle}
        {...restListProps}
      >
        {listChildren}
      </SortableList.List>
      {outsideHandle ? (
        <SortableList.Handle data-testid={`handle-outside${suffix}`}>x</SortableList.Handle>
      ) : null}
      {outsideMoveButton ? (
        <SortableList.MoveButton to="next" data-testid={`move-outside${suffix}`}>
          x
        </SortableList.MoveButton>
      ) : null}
    </SortableList.Root>
  )

  if (bare) {
    return sortable
  }

  let named = sortable
  if (naming === 'field') {
    named = (
      <Field.Root data-testid={`field${suffix}`} {...fieldProps}>
        <Field.Label
          id={`f-label${suffix}`}
          data-testid={`field-label${suffix}`}
          render={<div />}
          nativeLabel={false}
        >
          Priorities
        </Field.Label>
        {sortable}
      </Field.Root>
    )
  }

  const content = (
    <React.Fragment>
      <button type="button" data-testid={`before${suffix}`}>
        before
      </button>
      {named}
      <button type="button" data-testid={`after${suffix}`}>
        after
      </button>
    </React.Fragment>
  )
  if (!form) {
    return <div>{content}</div>
  }
  return (
    <form
      data-testid={`form${suffix}`}
      onSubmit={onSubmit ?? ((event: any) => event.preventDefault())}
    >
      {content}
      <button type="submit" data-testid={`submit${suffix}`}>
        Submit
      </button>
      <button type="reset" data-testid={`reset${suffix}`}>
        Reset
      </button>
    </form>
  )
}

export function Basic(props: FixtureProps) {
  return <SortableFixture {...props} />
}

export function Empty(props: FixtureProps) {
  return <SortableFixture defaultValue={[]} {...props} />
}

export function Ends(props: FixtureProps) {
  return <SortableFixture buttons="first-last" {...props} />
}

export function AllButtons(props: FixtureProps) {
  return <SortableFixture buttons="all" {...props} />
}

export function Horizontal(props: FixtureProps) {
  return <SortableFixture orientation="horizontal" {...props} />
}

export function Rtl(props: FixtureProps) {
  return (
    <DirectionProvider direction="rtl">
      <div dir="rtl">
        <SortableFixture orientation="horizontal" {...props} />
      </div>
    </DirectionProvider>
  )
}

export function Grid(props: FixtureProps) {
  return <SortableFixture orientation="grid" items={NINE} {...props} />
}

export const VARIABLE_HEIGHTS = [30, 90, 50, 30, 50]

export function Variable(props: FixtureProps) {
  return (
    <SortableFixture
      buttons="none"
      itemStyle={(_item, index) => ({ height: `${VARIABLE_HEIGHTS[index]}px` })}
      {...props}
    />
  )
}

export function ItemActivator(props: FixtureProps) {
  return (
    <SortableFixture
      rich
      listProps={{ style: { width: '420px' } }}
      {...props}
      rootProps={{ dragActivator: 'item', ...props.rootProps }}
    />
  )
}

export function Locked(props: FixtureProps) {
  return (
    <SortableFixture
      itemProps={(item) => (item === APPLES ? { disabled: true } : {})}
      {...props}
      rootProps={{ canMove: ({ to }: { to: number }) => to !== 0, ...props.rootProps }}
    />
  )
}

export function DisabledItem(props: FixtureProps & { disabledItem?: string }) {
  const { disabledItem = CHERRIES, ...rest } = props
  return (
    <SortableFixture
      itemProps={(item) => (item === disabledItem ? { disabled: true } : {})}
      {...rest}
    />
  )
}

export function Disabled(props: FixtureProps) {
  return <SortableFixture {...props} rootProps={{ disabled: true, ...props.rootProps }} />
}

export function ReadOnly(props: FixtureProps) {
  return <SortableFixture {...props} rootProps={{ readOnly: true, ...props.rootProps }} />
}

/** A handle the test calls to change the app's state without any event reaching the page. */
export interface Remote<Methods> {
  current: Methods | null
}

export const remote = <Methods,>(): Remote<Methods> => ({ current: null })

export function Switchable(
  props: FixtureProps & { remote: Remote<{ disable(): void; readOnly(): void }> },
) {
  const { remote: control, ...rest } = props
  const [disabled, setDisabled] = React.useState(false)
  const [readOnly, setReadOnly] = React.useState(false)
  control.current = { disable: () => setDisabled(true), readOnly: () => setReadOnly(true) }
  return (
    <div>
      <SortableFixture {...rest} rootProps={{ disabled, readOnly, ...rest.rootProps }} />
    </div>
  )
}

export interface ControlledProps extends FixtureProps {
  initial?: readonly unknown[]
  next?: readonly unknown[]
  frozen?: boolean
  onValueChange?: (value: unknown[], details: any) => void
  remote?: Remote<{ set(value: readonly unknown[]): void }>
}

export function Controlled(props: ControlledProps) {
  const {
    initial = FRUITS,
    next = REVERSED,
    frozen = false,
    onValueChange,
    remote: control,
    ...rest
  } = props
  const [value, setValue] = React.useState<readonly unknown[]>(initial)
  if (control) {
    control.current = { set: setValue }
  }
  return (
    <div>
      <button type="button" data-testid="set-value" onClick={() => setValue(next)}>
        Set value
      </button>
      <SortableFixture
        {...rest}
        items={value}
        rootProps={{
          value,
          onValueChange: (nextValue: unknown[], details: any) => {
            onValueChange?.(nextValue, details)
            if (!frozen && !details.isCanceled) {
              setValue(nextValue)
            }
          },
          ...rest.rootProps,
        }}
      />
    </div>
  )
}

export function Objects(props: FixtureProps) {
  return (
    <SortableFixture
      items={OBJECTS}
      {...props}
      rootProps={{
        itemToStringLabel: (item: ObjectItem) => item.name,
        itemToStringValue: (item: ObjectItem) => item.id,
        isItemEqualToValue: (item: ObjectItem, other: ObjectItem) => item.id === other.id,
        ...props.rootProps,
      }}
    />
  )
}

export function InForm(props: FixtureProps) {
  return <SortableFixture form {...props} />
}

export function Scroll(props: FixtureProps) {
  return (
    <SortableFixture
      items={Array.from({ length: 20 }, (_, index) => `Fruit ${index + 1}`)}
      buttons="none"
      {...props}
      listProps={{ className: 'sl-list sl-scroll', ...props.listProps }}
    />
  )
}

export function Page(props: FixtureProps & { count?: number }) {
  const { count = 30, ...rest } = props
  return (
    <SortableFixture
      items={Array.from({ length: count }, (_, index) => `Fruit ${index + 1}`)}
      buttons="none"
      {...rest}
    />
  )
}

export function InDialog(props: FixtureProps) {
  return (
    <Dialog.Root defaultOpen>
      <Dialog.Portal>
        <Dialog.Popup data-testid="dialog-popup">
          <Dialog.Title>Priorities</Dialog.Title>
          <SortableFixture {...props} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function Nested(props: { outerProps?: FixtureProps; innerProps?: FixtureProps }) {
  const inner = ['x1', 'x2', 'x3']
  return (
    <SortableFixture
      items={[APPLES, BANANAS, CHERRIES]}
      {...props.outerProps}
      extra={(item) =>
        item === BANANAS ? (
          <SortableFixture
            bare
            items={inner}
            suffix="-inner"
            rootProps={{ name: 'inner' }}
            {...props.innerProps}
          />
        ) : null
      }
    />
  )
}

export function Two(props: { first?: FixtureProps; second?: FixtureProps }) {
  return (
    <div>
      <SortableFixture form {...props.first} />
      <SortableFixture form suffix="-2" {...props.second} />
    </div>
  )
}

export function Toggled(props: FixtureProps) {
  const [shown, setShown] = React.useState(true)
  return (
    <div>
      <button
        type="button"
        data-testid="toggle"
        onClick={() => setShown((current: boolean) => !current)}
      >
        Toggle
      </button>
      {shown ? <SortableFixture {...props} /> : null}
    </div>
  )
}

export const byTestId = (testId: string) => screen.getByTestId(testId)
export const root = (suffix = '') => screen.getByTestId(`root${suffix}`)
export const list = (suffix = '') => screen.getByTestId(`list${suffix}`)
export const fieldLabel = (suffix = '') => screen.getByTestId(`field-label${suffix}`)
export const item = (name: string, suffix = '') => screen.getByTestId(`item-${slug(name)}${suffix}`)
export const queryItem = (name: string, suffix = '') =>
  screen.queryByTestId(`item-${slug(name)}${suffix}`)
export const text = (name: string, suffix = '') => screen.getByTestId(`text-${slug(name)}${suffix}`)
export const handle = (name: string, suffix = '') =>
  screen.getByTestId(`handle-${slug(name)}${suffix}`)
export const move = (name: string, to: string, suffix = '') =>
  screen.getByTestId(`move-${slug(name)}-${to}${suffix}`)
export const control = (kind: string, name: string, suffix = '') =>
  screen.getByTestId(`${kind}-${slug(name)}${suffix}`)
export const form = (suffix = '') => screen.getByTestId(`form${suffix}`) as HTMLFormElement

export const itemsOf = (suffix = '') =>
  Array.from(list(suffix).children).filter(
    (element: Element) => element.tagName === 'LI',
  ) as HTMLElement[]
export const order = (suffix = '') =>
  itemsOf(suffix).map((element) => element.getAttribute('data-name'))

export const statusRegion = (suffix = '') =>
  root(suffix).querySelector(':scope > [role="status"]') as HTMLElement
export const announced = (suffix = '') => (statusRegion(suffix).textContent ?? '').replace(/⁠/g, '')

export const hiddenValues = (suffix = '', name = 'fruits') =>
  Array.from(
    root(suffix).querySelectorAll<HTMLInputElement>(
      `:scope > input[type="hidden"][name="${name}"]`,
    ),
  ).map((input: HTMLInputElement) => input.value)

export const instructionsOf = (element: HTMLElement) => {
  const ids = (element.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
  return ids.map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[]
}

export const pressed = (name: string, suffix = '') =>
  handle(name, suffix).getAttribute('aria-pressed')

export const details = (spy: { mock: { calls: any[][] } }, call = -1) => spy.mock.calls.at(call)![1]

const parse = (value: string) => (value === '' ? 0 : Number.parseFloat(value))

/** The preview variables of an Item, in CSS px; an absent variable is 0. */
export function shift(name: string, suffix = '') {
  const element = item(name, suffix)
  return {
    x: parse(cssVariable(element, '--sortable-item-translate-x')),
    y: parse(cssVariable(element, '--sortable-item-translate-y')),
  }
}

/** The names of the Items that have a preview variable set. */
export function shiftedNames(suffix = '') {
  return itemsOf(suffix)
    .filter(
      (element) =>
        cssVariable(element, '--sortable-item-translate-x') !== '' ||
        cssVariable(element, '--sortable-item-translate-y') !== '',
    )
    .map((element) => element.getAttribute('data-name'))
}

/** A `keydown` on the focused handle, then `keyup`; `true` when nothing prevented the keydown. */
export async function pick(name: string) {
  await focus(handle(name))
  return pressKey('Enter')
}

/**
 * A `keydown` dispatched at any target; `true` when nothing prevented it. The test utils' own
 * `fireEvent.keyDown` only targets the active element, which is not what a key reaching an Item,
 * the List or the page is.
 */
export function dispatchKey(target: EventTarget, key: string, init: KeyboardEventInit = {}) {
  return target.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
  )
}

export async function until(condition: () => boolean, frames = 60) {
  for (let frame = 0; frame < frames && !condition(); frame += 1) {
    await realWait(16)
  }
}

/** The ids of the Items whose order the page shows now, in a single observation of the List. */
export function observeOrder(suffix = '') {
  const initial = order(suffix).join()
  const seen: Array<{ order: string[]; shifted: Array<string | null> }> = []
  const observer = new MutationObserver(() => {
    const now = order(suffix)
    if (now.join() !== initial) {
      seen.push({ order: now as string[], shifted: shiftedNames(suffix) })
    }
  })
  observer.observe(list(suffix), { childList: true, subtree: true })
  return {
    seen,
    stop: () => observer.disconnect(),
  }
}

export async function submit(target: HTMLFormElement) {
  await act(async () => {
    target.requestSubmit()
  })
}

export function outsideForm(cleanups: Array<() => void>) {
  const element = document.createElement('form')
  element.id = 'outside-form'
  document.body.appendChild(element)
  cleanups.push(() => element.remove())
  return element
}

/** Sets the app's value with no click, so no event outside the Root reaches the page. */
export async function setValueByApp(
  app: Remote<{ set(value: readonly unknown[]): void }>,
  value: readonly unknown[],
) {
  await act(async () => {
    app.current!.set(value)
  })
}
