import * as React from 'react'
import { afterEach, beforeEach, vi } from 'vitest'
import * as TextareaAutosizeModule from '@base-ui/react/textarea-autosize'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { act, screen } from '@mui/internal-test-utils'

export { frames, nextFrame, reasons, settle, values } from '../neutral/timing'

export const TextareaAutosize = (TextareaAutosizeModule as Record<string, any>).TextareaAutosize
export const ported = TextareaAutosize != null

export const nativeSupported =
  typeof CSS !== 'undefined' &&
  typeof CSS.supports === 'function' &&
  CSS.supports('field-sizing', 'content')

export const PLACEHOLDER = 'Write a message'
export const ROW = 24
export const EXTRA = 18

export const lines = (count: number) =>
  Array.from({ length: count }, (_, index) => `line ${index + 1}`).join('\n')

export const LONG_LINE =
  'a long line of words that wraps over several rows of the three hundred pixel column'

export const ARABIC = 'سطر أول\nسطر ثان\nسطر ثالث'

export const FIXTURE_CSS = `
.ta-column { width: 300px; }
.ta-narrow { width: 120px; }
.ta-textarea {
  display: block;
  box-sizing: border-box;
  width: 100%;
  margin: 0;
  padding: 8px;
  border: 1px solid rgb(0, 0, 0);
  font: 16px / 24px monospace;
  letter-spacing: 0;
  resize: none;
}
.ta-content-box { box-sizing: content-box; width: calc(100% - 18px); }
.ta-defaults { min-height: 64px; max-height: 120px; }
.ta-auto-width { display: inline-block; width: auto; }
.ta-small-text { font: 15px / 1.15 monospace; }
.ta-vertical { writing-mode: vertical-rl; }
.ta-spacer { height: 3000px; }
.ta-box { height: 200px; overflow: auto; }
.ta-box-spacer { height: 300px; }
`

function styleElement(ownerDocument: Document) {
  const element = ownerDocument.createElement('style')
  element.textContent = FIXTURE_CSS
  return element
}

export function useFixtureStyles() {
  let element: HTMLStyleElement | null = null
  beforeEach(() => {
    element = styleElement(document)
    document.head.appendChild(element)
  })
  afterEach(() => {
    element?.remove()
    element = null
  })
}

/** `CSS.supports` answers false for `field-sizing`, as before Chrome 123, Safari 26.2, Firefox 152. */
export function stubMeasuredPath() {
  const supports = CSS.supports.bind(CSS)
  const spy = vi
    .spyOn(CSS, 'supports')
    .mockImplementation((...args: any[]) =>
      args.join(' ').includes('field-sizing') ? false : (supports as any)(...args),
    )
  return () => spy.mockRestore()
}

export const PATHS = [
  { name: 'native', measured: false },
  { name: 'measured', measured: true },
]

export interface FixtureProps {
  suffix?: string
  field?: boolean
  fieldProps?: Record<string, any>
  label?: string
  classes?: string[]
  columnClassName?: string
  columnStyle?: Record<string, any>
  [prop: string]: any
}

const defined = (props: Record<string, any>) =>
  Object.fromEntries(Object.entries(props).filter(([, value]) => value !== undefined))

export function Basic(props: FixtureProps) {
  const {
    suffix = '',
    field = true,
    fieldProps = {},
    label = 'Message',
    classes = [],
    columnClassName = 'ta-column',
    columnStyle,
    ...textareaProps
  } = props

  const control = (
    <TextareaAutosize
      {...defined({
        'data-testid': `textarea${suffix}`,
        className: ['ta-textarea', ...classes].join(' '),
        name: 'message',
        minRows: 2,
        maxRows: 4,
        placeholder: PLACEHOLDER,
        ...textareaProps,
      })}
    />
  )

  return (
    <div data-testid={`column${suffix}`} className={columnClassName} style={columnStyle}>
      {field ? (
        <Field.Root data-testid={`field${suffix}`} {...fieldProps}>
          <Field.Label data-testid={`label${suffix}`}>{label}</Field.Label>
          {control}
        </Field.Root>
      ) : (
        control
      )}
    </div>
  )
}

export function ContentBox(props: FixtureProps) {
  return <Basic {...props} classes={['ta-content-box', ...(props.classes ?? [])]} />
}

export function Defaults(props: FixtureProps) {
  return (
    <Basic
      minRows={undefined}
      maxRows={undefined}
      {...props}
      classes={['ta-defaults', ...(props.classes ?? [])]}
    />
  )
}

export function AutoWidth(props: FixtureProps) {
  return <Basic {...props} classes={['ta-auto-width', ...(props.classes ?? [])]} />
}

export function Hidden(props: FixtureProps) {
  const [shown, setShown] = React.useState(false)
  return (
    <div>
      <button type="button" data-testid="show" onClick={() => setShown(true)}>
        Show
      </button>
      <div data-testid="container" hidden={!shown}>
        <Basic {...props} />
      </div>
    </div>
  )
}

export const FIVE_LINES = lines(5)

export function Controlled(props: FixtureProps & { initial?: string }) {
  const { initial = '', onValueChange, ...rest } = props
  const [value, setValue] = React.useState(initial)
  return (
    <div>
      <button type="button" data-testid="five" onClick={() => setValue(FIVE_LINES)}>
        Five lines
      </button>
      <button type="button" data-testid="clear" onClick={() => setValue('')}>
        Clear
      </button>
      <Basic
        {...rest}
        value={value}
        onValueChange={(next: string, details: any) => {
          onValueChange?.(next, details)
          setValue(next)
        }}
      />
    </div>
  )
}

export const THREE_LINES = lines(3)

export function InForm(props: FixtureProps) {
  return (
    <form data-testid="form" onSubmit={(event: any) => event.preventDefault()}>
      <Basic defaultValue={THREE_LINES} {...props} />
      <button type="submit" data-testid="submit">
        Submit
      </button>
      <button type="reset" data-testid="reset">
        Reset
      </button>
    </form>
  )
}

export function Required(props: FixtureProps) {
  const { suffix = '', ...rest } = props
  return (
    <Form data-testid="form">
      <div className="ta-column">
        <Field.Root data-testid={`field${suffix}`}>
          <Field.Label data-testid={`label${suffix}`}>Message</Field.Label>
          <TextareaAutosize
            {...defined({
              'data-testid': `textarea${suffix}`,
              className: 'ta-textarea',
              name: 'message',
              minRows: 2,
              maxRows: 4,
              required: true,
              ...rest,
            })}
          />
          <Field.Error match="valueMissing" data-testid={`error-missing${suffix}`}>
            Enter a message
          </Field.Error>
        </Field.Root>
      </div>
      <button type="submit" data-testid="submit">
        Submit
      </button>
    </Form>
  )
}

export const SCRIPTED_VALUE = lines(4)

export function Scripted(props: FixtureProps) {
  const { suffix = '' } = props
  return (
    <div>
      <button
        type="button"
        data-testid="write"
        onClick={() => {
          textarea(suffix).value = SCRIPTED_VALUE
        }}
      >
        Write
      </button>
      <Basic {...props} />
    </div>
  )
}

export function Rtl(props: FixtureProps) {
  return (
    <div dir="rtl">
      <Basic dir="rtl" defaultValue={ARABIC} label="رسالة" {...props} />
    </div>
  )
}

export function createShadowHost() {
  const host = document.createElement('div')
  host.setAttribute('data-testid', 'shadow-host')
  document.body.appendChild(host)
  const shadowRoot = host.attachShadow({ mode: 'open' })
  const container = document.createElement('div')
  shadowRoot.append(styleElement(document), container)
  return { host, shadowRoot, container, remove: () => host.remove() }
}

export function Shadow(props: FixtureProps) {
  return <Basic {...props} />
}

export function Scrolled(props: FixtureProps & { inBox?: boolean }) {
  const { inBox = false, ...rest } = props
  if (inBox) {
    return (
      <div data-testid="box" className="ta-box">
        <div className="ta-box-spacer" />
        <Basic {...rest} />
      </div>
    )
  }
  return (
    <div>
      <div className="ta-spacer" />
      <Basic {...rest} />
    </div>
  )
}

export function Server(props: FixtureProps) {
  return <Basic defaultValue={THREE_LINES} {...props} />
}

export const byTestId = (testId: string) => screen.getByTestId(testId)
export const textarea = (suffix = '') =>
  screen.getByTestId(`textarea${suffix}`) as HTMLTextAreaElement
export const field = (suffix = '') => screen.getByTestId(`field${suffix}`)
export const label = (suffix = '') => screen.getByTestId(`label${suffix}`)
export const column = (suffix = '') => screen.getByTestId(`column${suffix}`)
export const form = () => screen.getByTestId('form') as HTMLFormElement

export const height = (element: HTMLElement) => element.getBoundingClientRect().height
export const textareaCount = (root: Document | ShadowRoot = document) =>
  root.querySelectorAll('textarea').length

const valueSetter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!

export function setNativeValue(element: HTMLTextAreaElement, text: string) {
  valueSetter.call(element, text)
}

/** The value as an edit leaves it: the new text, the caret after `caret`, then an `input`. */
export async function typeText(element: HTMLTextAreaElement, text: string, caret = text.length) {
  await act(async () => {
    setNativeValue(element, text)
    element.setSelectionRange(caret, caret)
    element.dispatchEvent(
      new InputEvent('input', { bubbles: true, inputType: 'insertText', data: null }),
    )
  })
}

export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}

export async function blur(element: HTMLElement) {
  await act(async () => {
    element.blur()
  })
}

export async function click(element: HTMLElement) {
  await act(async () => {
    element.click()
  })
}

/** Runs `action` and reads `read()` in the first animation frame queued after it. */
export async function readAtNextFrame<T>(action: () => void, read: () => T): Promise<T> {
  let result: T | undefined
  await act(async () => {
    const frame = new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        result = read()
        resolve()
      })
    })
    action()
    await frame
  })
  return result as T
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

export async function resetForm(target: HTMLFormElement) {
  await act(async () => {
    target.reset()
  })
  await afterTasks()
}

export function collectResizeObserverErrors() {
  const messages: string[] = []
  const listener = (event: ErrorEvent) => {
    if (/ResizeObserver loop/.test(String(event.message))) {
      messages.push(event.message)
    }
  }
  window.addEventListener('error', listener)
  return { messages, stop: () => window.removeEventListener('error', listener) }
}

export const inlineStyle = (element: HTMLElement, property: string) =>
  element.style.getPropertyValue(property).replace(/\s+/g, ' ').trim()
