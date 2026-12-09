import { Stepper } from '@base-ui/react/stepper'
import { Field } from '@base-ui/react/field'
import { act, screen } from '@mui/internal-test-utils'

export const TITLES: Record<string, string> = {
  address: 'Address',
  shipping: 'Shipping',
  payment: 'Payment',
  review: 'Review',
}

export const DESCRIPTIONS: Record<string, string> = {
  address: 'Where to send it',
  shipping: 'Choose a carrier',
  payment: 'Card or transfer',
  review: 'Check and place',
}

/** Address, Shipping, Payment, Review */
export const STEPS = ['address', 'shipping', 'payment', 'review'] as const

export const titleOf = (value: string) => TITLES[value] ?? `Part ${value}`

export interface StepperOptions {
  /** Props of an Item, by value. */
  itemProps?: Record<string, Record<string, any>>
  /** Props of a Trigger, by value. */
  triggerProps?: Record<string, Record<string, any>>
  /** Props of a Panel, by value; `keepMounted` etc. */
  panelProps?: Record<string, Record<string, any>>
  /** Props of the List; it is named "Checkout" unless `listLabel` is `false`. */
  listProps?: Record<string, any>
  listLabel?: boolean
  /** Steps rendered without a Trigger: their Indicator, Title and Description sit in the Item (every one with `true`). */
  noTrigger?: boolean | readonly string[]
  /** Steps with a Description `description-<value>` (every one with `true`). */
  description?: boolean | readonly string[]
  /** A Separator `separator-<value>` in every Item but the last. */
  separator?: boolean
  /** The content of a Panel, by value; a paragraph by default. */
  content?: Record<string, any>
  /** Rendered at the end of an Item, by value. */
  extra?: Record<string, any>
  /** Previous (`previous`, "Back") and Next (`next`, "Continue") after the List; on by default. */
  controls?: boolean
  /** A Value part `value`, with these children when a function. */
  value?: boolean | ((state: any) => any)
}

const listed = (option: boolean | readonly string[] | undefined, value: string) =>
  option === true || (Array.isArray(option) && option.includes(value))

function renderPanel(value: string, options: StepperOptions) {
  return (
    <Stepper.Panel
      key={`panel-${value}`}
      value={value}
      data-testid={`panel-${value}`}
      {...options.panelProps?.[value]}
    >
      {options.content?.[value] ?? <p>{titleOf(value)} details</p>}
    </Stepper.Panel>
  )
}

function stepParts(value: string, options: StepperOptions) {
  return [
    <Stepper.Indicator key="indicator" data-testid={`indicator-${value}`} />,
    <Stepper.Title key="title" data-testid={`title-${value}`}>
      {titleOf(value)}
    </Stepper.Title>,
    listed(options.description, value) ? (
      <Stepper.Description key="description" data-testid={`description-${value}`}>
        {DESCRIPTIONS[value]}
      </Stepper.Description>
    ) : null,
  ]
}

/**
 * The checkout stepper between an optional Before button and an After button. In `'list'` each
 * Panel sits in its Item after the Trigger; in `'tabs'` the Panels follow the List. Without a
 * `value` or `defaultValue` the first step is the default one.
 */
export function Checkout(props: {
  rootProps?: Record<string, any>
  options?: StepperOptions
  steps?: readonly string[]
  before?: boolean
  after?: any
}) {
  const { rootProps = {}, options = {}, steps = STEPS, before = false, after } = props
  const tabs = rootProps.pattern === 'tabs'
  const initial =
    'value' in rootProps || 'defaultValue' in rootProps ? {} : { defaultValue: steps[0] }
  const label = options.listLabel === false ? {} : { 'aria-label': 'Checkout' }
  return (
    <div data-testid="container">
      {before ? <button type="button">Before</button> : null}
      <Stepper.Root data-testid="stepper" {...initial} {...rootProps}>
        <Stepper.List data-testid="list" {...label} {...options.listProps}>
          {steps.map((value, index) => (
            <Stepper.Item
              key={value}
              value={value}
              data-testid={`item-${value}`}
              {...options.itemProps?.[value]}
            >
              {listed(options.noTrigger, value) ? (
                stepParts(value, options)
              ) : (
                <Stepper.Trigger data-testid={`step-${value}`} {...options.triggerProps?.[value]}>
                  {stepParts(value, options)}
                </Stepper.Trigger>
              )}
              {options.separator && index < steps.length - 1 ? (
                <Stepper.Separator data-testid={`separator-${value}`} />
              ) : null}
              {tabs ? null : renderPanel(value, options)}
              {options.extra?.[value]}
            </Stepper.Item>
          ))}
        </Stepper.List>
        {tabs ? steps.map((value) => renderPanel(value, options)) : null}
        {options.controls === false ? null : (
          <Stepper.Previous data-testid="previous">Back</Stepper.Previous>
        )}
        {options.controls === false ? null : (
          <Stepper.Next data-testid="next">Continue</Stepper.Next>
        )}
        {options.value ? (
          <Stepper.Value data-testid="value">
            {typeof options.value === 'function' ? options.value : undefined}
          </Stepper.Value>
        ) : null}
      </Stepper.Root>
      {after ?? <button type="button">After</button>}
    </div>
  )
}

/** A Base UI Field `field-<name>` whose required text Control is `control-<name>`, labelled by its name. */
export function requiredField(
  name: string,
  fieldProps: Record<string, any> = {},
  controlProps: Record<string, any> = {},
) {
  return (
    <Field.Root name={name} data-testid={`field-${name}`} {...fieldProps}>
      <Field.Label>{name}</Field.Label>
      <Field.Control required data-testid={`control-${name}`} {...controlProps} />
    </Field.Root>
  )
}

/** A plain `input required` `control-<name>`, labelled by its name. */
export function nativeInput(name: string, props: Record<string, any> = {}) {
  return <input required name={name} aria-label={name} data-testid={`control-${name}`} {...props} />
}

export const stepper = () => screen.getByTestId('stepper')
export const list = () => screen.getByTestId('list')
export const step = (value: string) => screen.getByTestId(`step-${value}`)
export const item = (value: string) => screen.getByTestId(`item-${value}`)
export const panel = (value: string) => screen.getByTestId(`panel-${value}`)
export const queryPanel = (value: string) => screen.queryByTestId(`panel-${value}`)
export const title = (value: string) => screen.getByTestId(`title-${value}`)
export const indicator = (value: string) => screen.getByTestId(`indicator-${value}`)
export const description = (value: string) => screen.getByTestId(`description-${value}`)
export const separator = (value: string) => screen.getByTestId(`separator-${value}`)
export const control = (name: string) => screen.getByTestId(`control-${name}`) as HTMLInputElement
export const field = (name: string) => screen.getByTestId(`field-${name}`)
export const next = () => screen.getByTestId('next')
export const previous = () => screen.getByTestId('previous')
export const button = (name: string) => screen.getByRole('button', { name })
const testIdOf = (element: Element) => element.getAttribute('data-testid') ?? ''
const items = () => Array.from(stepper().querySelectorAll('[data-testid^="item-"]'))
/** The values of the Items with `data-current`. */
export const current = () =>
  items()
    .filter((element) => element.hasAttribute('data-current'))
    .map((element) => testIdOf(element).slice('item-'.length))
/** The values of the Items with `data-completed`. */
export const completed = () =>
  items()
    .filter((element) => element.hasAttribute('data-completed'))
    .map((element) => testIdOf(element).slice('item-'.length))
export const status = () => stepper().nextElementSibling as HTMLElement
export const announced = () => (status().textContent ?? '').replace(/⁠/g, '')

/** Moves focus to an element the way a reader's cursor or a script would. */
export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}

export async function settle() {
  await act(async () => {
    for (let index = 0; index < 5; index += 1) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0)
      })
    }
  })
}

export async function wait(milliseconds: number) {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, milliseconds)
    })
  })
}
