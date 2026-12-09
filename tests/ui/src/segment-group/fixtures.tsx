import * as React from 'react'
import * as SegmentGroupModule from '@base-ui/react/segment-group'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { expect } from 'vitest'
import { act, screen } from '@mui/internal-test-utils'
import { cssVariable, frames, nextFrame } from '../neutral/timing'

export {
  cssVariable,
  frames,
  nextFrame,
  perform,
  realWait,
  reasons,
  settle,
  tick,
  useWarningClock,
  values,
} from '../neutral/timing'

export const SegmentGroup = SegmentGroupModule.SegmentGroup
export const ported = SegmentGroup != null

export const PADDING = 3
export const ITEM_HEIGHT = 30

export interface ItemSpec {
  value: unknown
  label: string
  width?: number
  props?: Record<string, any>
}

export const ITEMS: ItemSpec[] = [
  { value: 'day', label: 'Day', width: 56 },
  { value: 'week', label: 'Week', width: 64 },
  { value: 'month', label: 'Month', width: 72 },
]

export type Sizing = 'fixed' | 'text' | 'fluid'

export interface FixtureProps {
  rootProps?: Record<string, any>
  indicatorProps?: Record<string, any>
  itemProps?: Record<string, Record<string, any>>
  items?: ItemSpec[]
  defaultValue?: unknown
  indicators?: number
  label?: boolean
  form?: boolean
  onSubmit?: (event: any) => unknown
  wrap?: false | 'div' | 'role'
  icons?: 'labelled' | 'bare' | false
  sizing?: Sizing
  itemKey?: string
  suffix?: string
}

const itemStyle = (spec: ItemSpec, sizing: Sizing, vertical: boolean) => {
  const base = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxSizing: 'border-box',
    height: `${ITEM_HEIGHT}px`,
    margin: '0px',
    whiteSpace: 'nowrap',
  }
  if (sizing === 'fluid') {
    return { ...base, flex: '1 1 0px', minWidth: '0px', padding: '0px' }
  }
  if (sizing === 'text') {
    return { ...base, flex: 'none', padding: '0px 8px' }
  }
  return {
    ...base,
    flex: 'none',
    padding: '0px',
    width: vertical ? '100px' : `${spec.width}px`,
  }
}

function Icon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 10 10" width="10" height="10">
      <rect width="10" height="10" />
    </svg>
  )
}

export function SegmentFixture(props: FixtureProps) {
  const {
    rootProps = {},
    indicatorProps = {},
    itemProps = {},
    items = ITEMS,
    indicators = 1,
    label = true,
    form = false,
    onSubmit,
    wrap = false,
    icons = false,
    sizing = 'fixed',
    itemKey = '',
    suffix = '',
  } = props
  const defaultValue = 'defaultValue' in props ? props.defaultValue : 'week'
  const vertical = rootProps.orientation === 'vertical'
  const rootStyle = {
    display: 'flex',
    flexDirection: vertical ? 'column' : 'row',
    position: 'relative',
    boxSizing: 'content-box',
    width: sizing === 'fluid' ? 'auto' : 'fit-content',
    flex: sizing === 'fluid' ? '1 1 auto' : 'none',
    padding: `${PADDING}px`,
    margin: '0px',
    ...rootProps.style,
  }
  const indicatorStyle = {
    position: 'absolute',
    left: '0px',
    top: '0px',
    boxSizing: 'border-box',
    translate: 'var(--active-segment-left) var(--active-segment-top)',
    width: 'var(--active-segment-width)',
    height: 'var(--active-segment-height)',
    ...indicatorProps.style,
  }
  const renderItem = (spec: ItemSpec, index: number) => {
    const value = String(spec.value)
    const key = `${itemKey}${index}-${value}`
    const item = (
      <SegmentGroup.Item
        key={key}
        value={spec.value}
        data-testid={`item-${value}${suffix}`}
        {...(icons === 'labelled' ? { 'aria-label': spec.label } : {})}
        {...spec.props}
        {...itemProps[value]}
        style={{ ...itemStyle(spec, sizing, vertical), ...itemProps[value]?.style }}
      >
        {icons ? <Icon /> : spec.label}
      </SegmentGroup.Item>
    )
    if (!wrap) {
      return item
    }
    return (
      <div
        key={key}
        data-testid={`wrapper-${value}${suffix}`}
        role={wrap === 'role' ? 'group' : undefined}
        style={{ display: 'flex', flex: 'none' }}
      >
        {item}
      </div>
    )
  }
  const segmentGroup = (
    <SegmentGroup.Root
      data-testid={`root${suffix}`}
      name={`view${suffix}`}
      {...(defaultValue === undefined ? {} : { defaultValue })}
      {...rootProps}
      style={rootStyle}
    >
      {Array.from({ length: indicators }, (_, index) => (
        <SegmentGroup.Indicator
          key={`indicator-${index}`}
          data-testid={index === 0 ? `indicator${suffix}` : `indicator-${index + 1}${suffix}`}
          {...indicatorProps}
          style={indicatorStyle}
        />
      ))}
      {items.map(renderItem)}
    </SegmentGroup.Root>
  )
  const labelled = label ? (
    <Field.Root>
      <Field.Label
        id={`f-label${suffix}`}
        data-testid={`label${suffix}`}
        render={<div />}
        nativeLabel={false}
      >
        View
      </Field.Label>
      {segmentGroup}
    </Field.Root>
  ) : (
    segmentGroup
  )
  const content = (
    <React.Fragment>
      <button type="button" data-testid={`before${suffix}`}>
        before
      </button>
      {labelled}
      <button type="button" data-testid={`after${suffix}`}>
        after
      </button>
    </React.Fragment>
  )
  if (!form) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto' }}>{content}</div>
    )
  }
  return (
    <form data-testid={`form${suffix}`} onSubmit={onSubmit}>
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
  return <SegmentFixture {...props} />
}

export function None(props: FixtureProps) {
  return <SegmentFixture defaultValue={undefined} {...props} />
}

export interface ControlledProps extends FixtureProps {
  initial?: unknown
  frozen?: boolean
  onValueChange?: (value: unknown, details: any) => void
}

export function Controlled(props: ControlledProps) {
  const { initial = 'week', frozen = false, onValueChange, ...rest } = props
  const [value, setValue] = React.useState<unknown>(initial)
  return (
    <div>
      <button type="button" data-testid="set-month" onClick={() => setValue('month')}>
        Set month
      </button>
      <SegmentFixture
        defaultValue={undefined}
        {...rest}
        rootProps={{
          value,
          onValueChange: (next: unknown, details: any) => {
            onValueChange?.(next, details)
            if (!frozen) {
              setValue(next)
            }
          },
          ...rest.rootProps,
        }}
      />
    </div>
  )
}

export function Vertical(props: FixtureProps) {
  return <SegmentFixture {...props} rootProps={{ orientation: 'vertical', ...props.rootProps }} />
}

export function Rtl(props: FixtureProps) {
  return (
    <DirectionProvider direction="rtl">
      <div dir="rtl">
        <SegmentFixture {...props} />
      </div>
    </DirectionProvider>
  )
}

export function WithDisabled(props: FixtureProps) {
  return (
    <SegmentFixture
      defaultValue="day"
      {...props}
      itemProps={{ week: { disabled: true }, ...props.itemProps }}
    />
  )
}

export function DisabledChecked(props: FixtureProps) {
  return <SegmentFixture {...props} itemProps={{ week: { disabled: true }, ...props.itemProps }} />
}

export function ReadOnly(props: FixtureProps) {
  return <SegmentFixture {...props} rootProps={{ readOnly: true, ...props.rootProps }} />
}

export function InForm(props: FixtureProps) {
  return <SegmentFixture form {...props} />
}

export function IconOnly(props: FixtureProps) {
  return <SegmentFixture icons="labelled" {...props} />
}

export function Unnamed(props: FixtureProps) {
  return <SegmentFixture label={false} {...props} />
}

export function Wrapped(props: FixtureProps) {
  return <SegmentFixture wrap="div" {...props} />
}

export function RoleWrapped(props: FixtureProps) {
  return <SegmentFixture wrap="role" {...props} />
}

export function Growing(props: FixtureProps & { dayLabel?: string }) {
  const { dayLabel = 'Day', ...rest } = props
  return (
    <SegmentFixture
      sizing="text"
      {...rest}
      items={[{ ...ITEMS[0], label: dayLabel }, ITEMS[1], ITEMS[2]]}
    />
  )
}

export function Replaced(
  props: FixtureProps & { generation?: number; withYear?: boolean; value?: unknown },
) {
  const { generation = 0, withYear = false, value = 'week', ...rest } = props
  const items: ItemSpec[] = [
    { ...ITEMS[0], width: generation === 0 ? 56 : 90 },
    ITEMS[1],
    ITEMS[2],
    ...(withYear ? [{ value: 'year', label: 'Year', width: 48 }] : []),
  ]
  return (
    <SegmentFixture
      defaultValue={undefined}
      {...rest}
      items={items}
      itemKey={`g${generation}-`}
      rootProps={{ value, onValueChange: () => {}, ...rest.rootProps }}
    />
  )
}

export function LateIndicator(props: FixtureProps) {
  const [shown, setShown] = React.useState(false)
  return (
    <div>
      <button
        type="button"
        data-testid="toggle-indicator"
        onClick={() => setShown((current: boolean) => !current)}
      >
        Toggle indicator
      </button>
      <SegmentFixture {...props} indicators={shown ? 1 : 0} />
    </div>
  )
}

export function Scaled(props: FixtureProps) {
  return (
    <div style={{ scale: '0.5', transformOrigin: '0px 0px' }}>
      <SegmentFixture {...props} />
    </div>
  )
}

export function Zoomed(props: FixtureProps) {
  return (
    <div data-testid="zoom" style={{ zoom: '1.5', fontSize: '16px' }}>
      <SegmentFixture sizing="text" {...props} />
    </div>
  )
}

export function Fluid(props: FixtureProps & { width?: number }) {
  const { width = 300, ...rest } = props
  return (
    <div data-testid="container" style={{ display: 'flex', width: `${width}px` }}>
      <SegmentFixture sizing="fluid" {...rest} />
    </div>
  )
}

export function Sticky(props: FixtureProps) {
  return (
    <div style={{ height: '3000px', paddingTop: '1200px' }}>
      <div style={{ position: 'sticky', top: '0px', background: 'white' }}>
        <SegmentFixture {...props} />
      </div>
    </div>
  )
}

export function Two(props: { first?: FixtureProps; second?: FixtureProps }) {
  return (
    <div>
      <SegmentFixture form {...props.first} />
      <SegmentFixture form suffix="-2" {...props.second} />
    </div>
  )
}

export function Required(props: FixtureProps & { onFormSubmit?: (values: unknown) => void }) {
  const { onFormSubmit, ...rest } = props
  return (
    <Form data-testid="base-form" onFormSubmit={onFormSubmit}>
      <SegmentFixture
        defaultValue={undefined}
        {...rest}
        rootProps={{ required: true, ...rest.rootProps }}
      />
      <button type="submit" data-testid="base-submit">
        Submit
      </button>
    </Form>
  )
}

export const byTestId = (testId: string) => screen.getByTestId(testId)
export const root = (suffix = '') => screen.getByTestId(`root${suffix}`)
export const item = (value: string, suffix = '') => screen.getByTestId(`item-${value}${suffix}`)
export const allItems = (suffix = '') =>
  ['day', 'week', 'month'].map((value) => item(value, suffix))
export const indicator = (suffix = '') => screen.getByTestId(`indicator${suffix}`)
export const queryIndicator = (suffix = '') => screen.queryByTestId(`indicator${suffix}`)
export const form = (suffix = '') => screen.getByTestId(`form${suffix}`) as HTMLFormElement
export const inputOf = (element: Element) => element.nextElementSibling as HTMLInputElement

export const checkedLabels = (suffix = '') =>
  allItems(suffix)
    .filter((element) => element.getAttribute('aria-checked') === 'true')
    .map((element) => element.textContent)

export const checkedInputs = (suffix = '') =>
  allItems(suffix)
    .filter((element) => inputOf(element).checked)
    .map((element) => inputOf(element).value)

export const formValue = (name = 'view', suffix = '') =>
  new FormData(form(suffix)).get(`${name}${suffix}`)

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

const EDGES = ['left', 'top', 'right', 'bottom'] as const

export function boxDelta(first: Element, second: Element) {
  const a = first.getBoundingClientRect()
  const b = second.getBoundingClientRect()
  return Math.max(...EDGES.map((edge) => Math.abs(a[edge] - b[edge])))
}

export const isMeasured = (element: HTMLElement) =>
  !element.hasAttribute('hidden') && cssVariable(element, '--active-segment-width') !== ''

export async function until(condition: () => boolean, limit = 60) {
  for (let frame = 0; frame < limit && !condition(); frame += 1) {
    await nextFrame()
  }
}

export async function untilMeasured(suffix = '') {
  await until(() => isMeasured(indicator(suffix)))
  expect(indicator(suffix)).not.toHaveAttribute('hidden')
  await frames(1)
}

export async function untilOver(target: () => Element, suffix = '', limit = 60) {
  await until(() => boxDelta(indicator(suffix), target()) <= 1, limit)
  expect(boxDelta(indicator(suffix), target())).toBeLessThanOrEqual(1)
}

export function addStyle(css: string) {
  const element = document.createElement('style')
  element.textContent = css
  document.head.appendChild(element)
  return () => element.remove()
}

export const TRANSITION_CSS =
  '[data-testid^="indicator"] { transition: translate 200ms linear; }\n' +
  '[data-testid^="indicator"][data-resizing] { transition: none; }'

export interface IndicatorSnapshot {
  hidden: boolean
  left: string
  width: string
  resizing: boolean
  animations: number
}

export function snapshotOf(element: HTMLElement): IndicatorSnapshot {
  return {
    hidden: element.hasAttribute('hidden'),
    left: cssVariable(element, '--active-segment-left'),
    width: cssVariable(element, '--active-segment-width'),
    resizing: element.hasAttribute('data-resizing'),
    animations: element.getAnimations().length,
  }
}

export function recordIndicator(scope: HTMLElement, testId = 'indicator') {
  const snapshots: IndicatorSnapshot[] = []
  const take = () => {
    const element = scope.querySelector<HTMLElement>(`[data-testid="${testId}"]`)
    if (element) {
      snapshots.push(snapshotOf(element))
    }
  }
  const observer = new MutationObserver(take)
  observer.observe(scope, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['hidden', 'style', 'data-resizing'],
  })
  return {
    snapshots,
    stop: () => observer.disconnect(),
  }
}

export const px = (value: number) => `${value}px`

export const FONT_URL = () => new URL('./paper-mono.woff2', import.meta.url).href
