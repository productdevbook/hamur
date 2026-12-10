import * as React from 'react'
import * as TransferListModule from '@base-ui/react/transfer-list'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Field } from '@base-ui/react/field'
import { Fieldset } from '@base-ui/react/fieldset'
import { Form } from '@base-ui/react/form'
import { Toolbar } from '@base-ui/react/toolbar'
import { vi } from 'vitest'
import { act, fireEvent, screen, within } from '@mui/internal-test-utils'

export { perform, reasons, settle, tick, useWarningClock, values } from '../neutral/timing'

export const TransferList = (TransferListModule as Record<string, any>).TransferList
export const ported = TransferList != null

export const LEATHER = 'Leather seats'
export const FRONT = 'Front seat warmers'
export const RACK = 'Rear bike rack'
export const REAR = 'Rear seat warmers'
export const SUNROOF = 'Sunroof'
export const HITCH = 'Tow hitch'

export const ITEMS = [LEATHER, FRONT, RACK, REAR, SUNROOF, HITCH]

export const ITEM_HEIGHT = 32

export type Side = 'source' | 'target'

export interface UpgradeObject {
  id: string
  name: string
}

export const OBJECTS: UpgradeObject[] = ITEMS.map((name) => ({
  id: name.toLowerCase().replace(/\s+/g, '-'),
  name,
}))

export const objectOf = (name: string): UpgradeObject => ({
  id: name.toLowerCase().replace(/\s+/g, '-'),
  name,
})

export const labelOf = (item: unknown) =>
  typeof item === 'string' ? item : String((item as { name?: unknown }).name ?? item)

export const slug = (name: string) => name.toLowerCase().replace(/\s+/g, '-')

export interface FixtureProps {
  rootProps?: Record<string, any>
  items?: readonly unknown[]
  defaultValue?: unknown[]
  sourceListProps?: Record<string, any>
  targetListProps?: Record<string, any>
  sourceFilterProps?: Record<string, any>
  targetFilterProps?: Record<string, any>
  filters?: boolean
  actions?: 'default' | 'none' | 'reorder'
  naming?: 'field' | 'fieldset' | 'none'
  fieldProps?: Record<string, any>
  description?: boolean
  form?: boolean
  onSubmit?: (event: any) => unknown
  suffix?: string
  sourceLabel?: boolean
  secondSource?: boolean
  itemValue?: (item: unknown, side: Side) => unknown
  itemStyle?: Record<string, any>
  listStyle?: Record<string, any>
}

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 10 10" width="10" height="10">
      <path d="M0 5h10" />
    </svg>
  )
}

export function TransferFixture(props: FixtureProps) {
  const {
    rootProps = {},
    items = ITEMS,
    defaultValue,
    sourceListProps = {},
    targetListProps = {},
    sourceFilterProps = {},
    targetFilterProps = {},
    filters = false,
    actions = 'default',
    naming = 'field',
    fieldProps = {},
    description = false,
    form = false,
    onSubmit,
    suffix = '',
    sourceLabel = true,
    secondSource = false,
    itemValue,
    itemStyle = {},
    listStyle = {},
  } = props

  const renderItem = (side: Side) => (item: unknown) => {
    const name = labelOf(item)
    return (
      <TransferList.Item
        key={`${side}-${slug(name)}`}
        value={itemValue ? itemValue(item, side) : item}
        data-testid={`option-${slug(name)}${suffix}`}
        style={{ boxSizing: 'border-box', height: `${ITEM_HEIGHT}px`, ...itemStyle }}
      >
        <TransferList.ItemText>{name}</TransferList.ItemText>
      </TransferList.Item>
    )
  }

  const side = (which: Side) => {
    const Part = which === 'source' ? TransferList.Source : TransferList.Target
    const {
      children: listChildren,
      style: ownListStyle,
      ...listProps
    } = which === 'source' ? sourceListProps : targetListProps
    const filterProps = which === 'source' ? sourceFilterProps : targetFilterProps
    const withLabel = which === 'target' || sourceLabel
    return (
      <Part data-testid={`side-${which}${suffix}`}>
        {withLabel ? (
          <TransferList.Label data-testid={`label-${which}${suffix}`}>
            {which === 'source' ? 'Available' : 'Chosen'}
          </TransferList.Label>
        ) : null}
        {filters ? (
          <TransferList.Filter
            aria-label={which === 'source' ? 'Filter available' : 'Filter chosen'}
            data-testid={`filter-${which}${suffix}`}
            {...filterProps}
          />
        ) : null}
        <TransferList.List
          data-testid={`list-${which}${suffix}`}
          {...listProps}
          style={{ ...listStyle, ...ownListStyle }}
        >
          {listChildren ?? renderItem(which)}
        </TransferList.List>
        <TransferList.Empty data-testid={`empty-${which}${suffix}`}>
          {which === 'source' ? 'No items available' : 'No items chosen'}
        </TransferList.Empty>
      </Part>
    )
  }

  const actionParts =
    actions === 'none' ? null : (
      <React.Fragment>
        <TransferList.Action action="moveToTarget" data-testid={`action-moveToTarget${suffix}`}>
          Add
        </TransferList.Action>
        <TransferList.Action
          action="moveAllToTarget"
          data-testid={`action-moveAllToTarget${suffix}`}
        >
          <ArrowIcon />
        </TransferList.Action>
        <TransferList.Action action="moveToSource" data-testid={`action-moveToSource${suffix}`}>
          Remove
        </TransferList.Action>
        <TransferList.Action
          action="moveAllToSource"
          data-testid={`action-moveAllToSource${suffix}`}
        >
          <ArrowIcon />
        </TransferList.Action>
      </React.Fragment>
    )

  const order =
    actions === 'reorder' ? (
      <Toolbar.Root aria-label="Order" data-testid={`toolbar${suffix}`}>
        <Toolbar.Button
          data-testid={`action-moveUp${suffix}`}
          render={<TransferList.Action action="moveUp" />}
        >
          <ArrowIcon />
        </Toolbar.Button>
        <Toolbar.Button
          data-testid={`action-moveDown${suffix}`}
          render={<TransferList.Action action="moveDown" />}
        >
          <ArrowIcon />
        </Toolbar.Button>
      </Toolbar.Root>
    ) : null

  const transferList = (
    <TransferList.Root
      data-testid={`root${suffix}`}
      name="upgrades"
      items={items}
      {...(defaultValue === undefined ? {} : { defaultValue })}
      {...rootProps}
    >
      {side('source')}
      {secondSource ? <TransferList.Source data-testid={`side-source-extra${suffix}`} /> : null}
      {actionParts}
      {side('target')}
      {order}
    </TransferList.Root>
  )

  let named = transferList
  if (naming === 'field') {
    named = (
      <Field.Root data-testid={`field${suffix}`} {...fieldProps}>
        <Field.Label
          id={`f-label${suffix}`}
          data-testid={`field-label${suffix}`}
          render={<div />}
          nativeLabel={false}
        >
          Upgrades
        </Field.Label>
        {transferList}
        {description ? (
          <Field.Description data-testid={`description${suffix}`}>
            Pick the upgrades for the car
          </Field.Description>
        ) : null}
      </Field.Root>
    )
  } else if (naming === 'fieldset') {
    named = (
      <Fieldset.Root data-testid={`fieldset${suffix}`}>
        <Fieldset.Legend data-testid={`legend${suffix}`}>Upgrades</Fieldset.Legend>
        {transferList}
      </Fieldset.Root>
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
  return <TransferFixture {...props} />
}

export function Chosen(props: FixtureProps) {
  return <TransferFixture defaultValue={[RACK, SUNROOF]} {...props} />
}

export interface ControlledProps extends FixtureProps {
  initial?: unknown[]
  next?: unknown[]
  frozen?: boolean
  onValueChange?: (value: unknown[], details: any) => void
}

export function Controlled(props: ControlledProps) {
  const { initial = [], next = [SUNROOF], frozen = false, onValueChange, ...rest } = props
  const [value, setValue] = React.useState<unknown[]>(initial)
  return (
    <div>
      <button type="button" data-testid="set-value" onClick={() => setValue(next)}>
        Set value
      </button>
      <TransferFixture
        {...rest}
        rootProps={{
          value,
          onValueChange: (nextValue: unknown[], details: any) => {
            onValueChange?.(nextValue, details)
            if (!frozen) {
              setValue(nextValue)
            }
          },
          ...rest.rootProps,
        }}
      />
    </div>
  )
}

export const isFrontDisabled = (item: unknown) => labelOf(item) === FRONT

export function WithDisabled(props: FixtureProps) {
  return (
    <TransferFixture
      {...props}
      rootProps={{ isItemDisabled: isFrontDisabled, ...props.rootProps }}
    />
  )
}

export function Reorderable(props: FixtureProps) {
  return (
    <TransferFixture
      defaultValue={[RACK, SUNROOF]}
      actions="reorder"
      {...props}
      rootProps={{ reorderable: true, ...props.rootProps }}
    />
  )
}

export function Filtered(props: FixtureProps) {
  return <TransferFixture filters {...props} />
}

export const SCROLL_LIST_STYLE = {
  display: 'block',
  height: `${ITEM_HEIGHT * 3}px`,
  overflowY: 'auto',
  margin: '0px',
  padding: '0px',
  boxSizing: 'border-box',
}

export function Draggable(props: FixtureProps) {
  return (
    <TransferFixture
      defaultValue={[RACK, SUNROOF]}
      listStyle={SCROLL_LIST_STYLE}
      {...props}
      rootProps={{ allowDrag: true, reorderable: true, ...props.rootProps }}
    />
  )
}

export function InForm(props: FixtureProps) {
  return <TransferFixture form {...props} />
}

export function Required(props: FixtureProps & { onFormSubmit?: (values: unknown) => void }) {
  const { onFormSubmit, ...rest } = props
  return (
    <Form data-testid="base-form" onFormSubmit={onFormSubmit}>
      <TransferFixture {...rest} rootProps={{ required: true, ...rest.rootProps }} />
      <button type="submit" data-testid="base-submit">
        Submit
      </button>
    </Form>
  )
}

export function ReadOnly(props: FixtureProps) {
  return <TransferFixture {...props} rootProps={{ readOnly: true, ...props.rootProps }} />
}

export function Disabled(props: FixtureProps) {
  return <TransferFixture {...props} rootProps={{ disabled: true, ...props.rootProps }} />
}

export function Objects(props: FixtureProps) {
  return (
    <TransferFixture
      items={OBJECTS}
      {...props}
      rootProps={{
        itemToStringLabel: (item: UpgradeObject) => item.name,
        itemToStringValue: (item: UpgradeObject) => item.id,
        isItemEqualToValue: (item: UpgradeObject, value: UpgradeObject) => item.id === value.id,
        ...props.rootProps,
      }}
    />
  )
}

export const MANY = Array.from({ length: 1000 }, (_, index) => ({
  id: index,
  name: `Option ${index}`,
}))
export const WINDOW = 8

const windowFor = (id: number) => Math.min(Math.max(id - 3, 0), MANY.length - WINDOW)

export function Virtualized(
  props: FixtureProps & {
    onItemHighlighted?: (item: unknown, details: { index: number }) => void
  },
) {
  const { onItemHighlighted, ...rest } = props
  const [start, setStart] = React.useState(0)
  const listProps = (side: Side, own: Record<string, any> = {}) => ({
    virtualized: true,
    style: { display: 'block', height: `${ITEM_HEIGHT * WINDOW}px`, overflowY: 'auto' },
    onItemHighlighted: (item: { id: number } | undefined, details: { index: number }) => {
      onItemHighlighted?.(item, details)
      if (item) {
        setStart(windowFor(item.id))
      }
    },
    children: (item: { id: number; name: string }, index: number) =>
      side === 'target' || (item.id >= start && item.id < start + WINDOW) ? (
        <TransferList.Item
          key={item.id}
          value={item}
          index={index}
          data-testid={`option-${item.id}`}
          style={{ boxSizing: 'border-box', height: `${ITEM_HEIGHT}px` }}
        >
          <TransferList.ItemText>{item.name}</TransferList.ItemText>
        </TransferList.Item>
      ) : null,
    ...own,
  })
  return (
    <TransferFixture
      items={MANY}
      {...rest}
      rootProps={{
        itemToStringLabel: (item: { name: string }) => item.name,
        isItemEqualToValue: (item: { id: number }, value: { id: number }) => item.id === value.id,
        ...rest.rootProps,
      }}
      sourceListProps={listProps('source', rest.sourceListProps)}
      targetListProps={listProps('target', rest.targetListProps)}
    />
  )
}

export const RTL_LIST_STYLE = { display: 'flex', flexDirection: 'row' }
export const RTL_ITEM_STYLE = { width: '120px', flex: 'none' }

export function Rtl(props: FixtureProps) {
  return (
    <DirectionProvider direction="rtl">
      <div dir="rtl">
        <TransferFixture
          listStyle={RTL_LIST_STYLE}
          itemStyle={RTL_ITEM_STYLE}
          {...props}
          sourceListProps={{ orientation: 'horizontal', ...props.sourceListProps }}
          targetListProps={{ orientation: 'horizontal', ...props.targetListProps }}
        />
      </div>
    </DirectionProvider>
  )
}

export function Unnamed(props: FixtureProps) {
  return <TransferFixture naming="none" {...props} />
}

export function NoActions(props: FixtureProps) {
  return <TransferFixture actions="none" {...props} />
}

export function Two(props: { first?: FixtureProps; second?: FixtureProps }) {
  return (
    <div>
      <TransferFixture form {...props.first} />
      <TransferFixture form suffix="-2" {...props.second} />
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
      {shown ? <TransferFixture {...props} /> : null}
    </div>
  )
}

export const byTestId = (testId: string) => screen.getByTestId(testId)
export const root = (suffix = '') => screen.getByTestId(`root${suffix}`)
export const list = (which: Side, suffix = '') => screen.getByTestId(`list-${which}${suffix}`)
export const sidePart = (which: Side, suffix = '') => screen.getByTestId(`side-${which}${suffix}`)
export const label = (which: Side, suffix = '') => screen.getByTestId(`label-${which}${suffix}`)
export const filter = (which: Side, suffix = '') =>
  screen.getByTestId(`filter-${which}${suffix}`) as HTMLInputElement
export const empty = (which: Side, suffix = '') => screen.getByTestId(`empty-${which}${suffix}`)
export const queryEmpty = (which: Side, suffix = '') =>
  screen.queryByTestId(`empty-${which}${suffix}`)
export const action = (name: string, suffix = '') => screen.getByTestId(`action-${name}${suffix}`)
export const form = (suffix = '') => screen.getByTestId(`form${suffix}`) as HTMLFormElement
export const option = (name: string, suffix = '') =>
  screen.getByTestId(`option-${slug(name)}${suffix}`)
export const queryOption = (name: string, suffix = '') =>
  screen.queryByTestId(`option-${slug(name)}${suffix}`)

export const optionsIn = (which: Side, suffix = '') =>
  within(list(which, suffix)).queryAllByRole('option')
export const shown = (which: Side, suffix = '') =>
  optionsIn(which, suffix).map((element) => element.textContent ?? '')
export const selectedIn = (which: Side, suffix = '') =>
  optionsIn(which, suffix)
    .filter((element) => element.getAttribute('aria-selected') === 'true')
    .map((element) => element.textContent ?? '')

export const status = (suffix = '') => root(suffix).lastElementChild as HTMLElement
export const announced = (suffix = '') => (status(suffix).textContent ?? '').replace(/⁠/g, '')

export const hiddenValues = (suffix = '', name = 'upgrades') =>
  Array.from(
    root(suffix).querySelectorAll<HTMLInputElement>(`input[type="hidden"][name="${name}"]`),
  ).map((input) => input.value)

export const entries = (target: HTMLFormElement, name = 'upgrades') =>
  new FormData(target).getAll(name)

export function createEntriesSpy(name = 'upgrades') {
  return vi.fn((event: any) => {
    event.preventDefault()
    return new FormData(event.currentTarget).getAll(name)
  })
}

export const details = (spy: { mock: { calls: any[][] } }, call = -1) => spy.mock.calls.at(call)![1]

export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}

export async function typeQuery(target: HTMLInputElement, value: string) {
  await fireEvent.input(target, { target: { value } })
}

export async function resetForm(target: HTMLFormElement) {
  await act(async () => {
    target.reset()
    await new Promise((resolve) => {
      setTimeout(resolve, 0)
    })
    await new Promise((resolve) => {
      setTimeout(resolve, 0)
    })
  })
}

export async function afterTasks() {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 0)
    })
    await new Promise((resolve) => {
      setTimeout(resolve, 0)
    })
  })
}

const isCapture = (options: unknown) =>
  options === true ||
  (typeof options === 'object' && options !== null && 'capture' in options
    ? Boolean((options as { capture?: boolean }).capture)
    : false)

export function recordCaptureKeydown() {
  const live = new Map<EventTarget, Set<unknown>>()
  const add = EventTarget.prototype.addEventListener
  const remove = EventTarget.prototype.removeEventListener
  EventTarget.prototype.addEventListener = function patchedAdd(
    this: EventTarget,
    type: string,
    listener: any,
    options?: any,
  ) {
    if (type === 'keydown' && isCapture(options) && listener) {
      const set = live.get(this) ?? new Set()
      set.add(listener)
      live.set(this, set)
    }
    return add.call(this, type, listener, options)
  }
  EventTarget.prototype.removeEventListener = function patchedRemove(
    this: EventTarget,
    type: string,
    listener: any,
    options?: any,
  ) {
    if (type === 'keydown' && isCapture(options)) {
      live.get(this)?.delete(listener)
    }
    return remove.call(this, type, listener, options)
  }
  return {
    attached: (targets: EventTarget[]) =>
      targets.reduce((count, target) => count + (live.get(target)?.size ?? 0), 0),
    restore() {
      EventTarget.prototype.addEventListener = add
      EventTarget.prototype.removeEventListener = remove
    },
  }
}

export function recordMutations(target: HTMLElement) {
  const records: MutationRecord[] = []
  const observer = new MutationObserver((changes) => records.push(...changes))
  observer.observe(target, { subtree: true, childList: true, characterData: true })
  return {
    take() {
      records.push(...observer.takeRecords())
      return records
    },
    stop: () => observer.disconnect(),
  }
}

function dragEventOf(type: string, dataTransfer: DataTransfer, x: number, y: number) {
  return new DragEvent(type, {
    bubbles: true,
    cancelable: true,
    dataTransfer,
    clientX: x,
    clientY: y,
  })
}

export type Half = 'start' | 'end'

function pointIn(target: Element, where: Half | 'edge', axis: 'x' | 'y') {
  const rect = target.getBoundingClientRect()
  if (where === 'edge') {
    return { x: rect.left + rect.width / 2, y: rect.bottom - 4 }
  }
  if (axis === 'y') {
    return {
      x: rect.left + rect.width / 2,
      y: where === 'start' ? rect.top + rect.height * 0.1 : rect.bottom - rect.height * 0.1,
    }
  }
  return {
    x: where === 'start' ? rect.left + rect.width * 0.1 : rect.right - rect.width * 0.1,
    y: rect.top + rect.height / 2,
  }
}

export async function startDrag(source: Element) {
  const dataTransfer = new DataTransfer()
  const rect = source.getBoundingClientRect()
  await fireEvent(
    source,
    dragEventOf('dragstart', dataTransfer, rect.left + 4, rect.top + rect.height / 2),
  )
  return dataTransfer
}

export async function dragOver(
  target: Element,
  where: Half | 'edge',
  dataTransfer: DataTransfer,
  axis: 'x' | 'y' = 'y',
) {
  const { x, y } = pointIn(target, where, axis)
  await fireEvent(target, dragEventOf('dragenter', dataTransfer, x, y))
  return fireEvent(target, dragEventOf('dragover', dataTransfer, x, y))
}

export async function drop(
  source: Element,
  target: Element,
  where: Half,
  dataTransfer: DataTransfer,
  axis: 'x' | 'y' = 'y',
) {
  const { x, y } = pointIn(target, where, axis)
  await act(async () => {
    await fireEvent(target, dragEventOf('drop', dataTransfer, x, y))
  })
  await act(async () => {
    await fireEvent(source, dragEventOf('dragend', dataTransfer, x, y))
  })
}

export async function dragItem(
  source: Element,
  target: Element,
  where: Half,
  axis: 'x' | 'y' = 'y',
) {
  const dataTransfer = await startDrag(source)
  await dragOver(target, where, dataTransfer, axis)
  await drop(source, target, where, dataTransfer, axis)
}

export async function pressWith(
  modifier: 'Control' | 'Shift',
  run: () => Promise<void>,
  user: any,
) {
  await user.keyboard(`{${modifier}>}`)
  await run()
  await user.keyboard(`{/${modifier}}`)
}
