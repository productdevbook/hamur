import * as React from 'react'
import * as MaskedInputModule from '@base-ui/react/masked-input'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { act, screen } from '@mui/internal-test-utils'

export { reasons, settle, tick, useWarningClock, values } from '../neutral/timing'

export const MaskedInput = (MaskedInputModule as Record<string, any>).MaskedInput
export const ported = MaskedInput != null

export const PHONE_MASK = '(999) 999-9999'
export const TEL_MASK = '+1 (999) 999-9999'
export const CODE_MASK = '999 999'
export const PLATE_MASK = 'AAA-9999'
export const ARRAY_MASK = ['+44 ', /\d/, /\d/, /\d/, /\d/, ' ', /\d/, /\d/, /\d/, /\d/, /\d/, /\d/]
export const PLATE_TOKENS = {
  A: { pattern: /[A-Z]/, transform: (char: string) => char.toUpperCase() },
}

export const cardMask = (value: string) =>
  /^3[47]/.test(value) ? '9999 999999 99999' : '9999 9999 9999 9999'

export function luhnValid(digits: string) {
  let sum = 0
  for (let index = 0; index < digits.length; index += 1) {
    let digit = Number(digits[digits.length - 1 - index])
    if (index % 2 === 1) {
      digit *= 2
      if (digit > 9) {
        digit -= 9
      }
    }
    sum += digit
  }
  return sum % 10 === 0
}

export function createUnstableMask() {
  let calls = 0
  return (_value: string) => {
    calls += 1
    return calls % 2 === 0 ? '9-999' : '99-99'
  }
}

export interface FixtureProps {
  rootProps?: Record<string, any>
  inputProps?: Record<string, any>
  guideProps?: Record<string, any>
  fieldProps?: Record<string, any>
  guide?: boolean
  field?: boolean
  label?: string
  description?: string | null
  errors?: boolean
  customError?: boolean
  form?: 'native' | 'base' | false
  formProps?: Record<string, any>
  suffix?: string
  styled?: boolean
}

export const INPUT_STYLE = {
  boxSizing: 'border-box',
  width: '320px',
  margin: '0px',
  padding: '4px 10px',
  border: '1px solid rgb(0, 0, 0)',
  font: '16px / 24px sans-serif',
  letterSpacing: '0px',
}

export const GUIDE_STYLE = {
  boxSizing: 'border-box',
  position: 'absolute',
  top: '0px',
  left: '0px',
  right: '0px',
  bottom: '0px',
  display: 'flex',
  alignItems: 'center',
  margin: '0px',
  padding: '4px 10px',
  border: '1px solid transparent',
  font: '16px / 24px sans-serif',
  letterSpacing: '0px',
  whiteSpace: 'pre',
  overflow: 'hidden',
  pointerEvents: 'none',
}

export function MaskedFixture(props: FixtureProps) {
  const {
    rootProps = {},
    inputProps = {},
    guideProps = {},
    fieldProps = {},
    guide = true,
    field = true,
    label = 'Phone number',
    description = '10-digit phone number',
    errors = false,
    customError = false,
    form = false,
    formProps = {},
    suffix = '',
    styled = false,
  } = props

  const masked = (
    <MaskedInput.Root
      data-testid={`root${suffix}`}
      name="phone"
      mask={PHONE_MASK}
      {...(styled ? { style: { position: 'relative', width: '320px' } } : {})}
      {...rootProps}
    >
      <MaskedInput.Input
        data-testid={`input${suffix}`}
        autoComplete="tel-national"
        {...(styled ? { style: INPUT_STYLE } : {})}
        {...inputProps}
      />
      {guide ? (
        <MaskedInput.Guide
          data-testid={`guide${suffix}`}
          {...(styled ? { style: GUIDE_STYLE } : {})}
          {...guideProps}
        />
      ) : null}
    </MaskedInput.Root>
  )

  const content = field ? (
    <Field.Root data-testid={`field${suffix}`} {...fieldProps}>
      <Field.Label data-testid={`label${suffix}`}>{label}</Field.Label>
      {masked}
      {description == null ? null : (
        <Field.Description data-testid={`description${suffix}`}>{description}</Field.Description>
      )}
      {errors ? (
        <React.Fragment>
          <Field.Error match="valueMissing" data-testid={`error-missing${suffix}`}>
            Enter a phone number
          </Field.Error>
          <Field.Error match="patternMismatch" data-testid={`error-pattern${suffix}`}>
            Enter all 10 digits
          </Field.Error>
        </React.Fragment>
      ) : null}
      {customError ? (
        <Field.Error match="customError" data-testid={`error-custom${suffix}`} />
      ) : null}
    </Field.Root>
  ) : (
    masked
  )

  const around = (
    <React.Fragment>
      <button type="button" data-testid={`before${suffix}`}>
        before
      </button>
      {content}
      <button type="button" data-testid={`after${suffix}`}>
        after
      </button>
    </React.Fragment>
  )

  if (form === 'base') {
    return (
      <Form data-testid={`form${suffix}`} {...formProps}>
        {around}
        <button type="submit" data-testid={`submit${suffix}`}>
          Submit
        </button>
        <button type="reset" data-testid={`reset${suffix}`}>
          Reset
        </button>
      </Form>
    )
  }
  if (form === 'native') {
    return (
      <form
        data-testid={`form${suffix}`}
        onSubmit={(event: any) => event.preventDefault()}
        {...formProps}
      >
        {around}
        <button type="submit" data-testid={`submit${suffix}`}>
          Submit
        </button>
        <button type="reset" data-testid={`reset${suffix}`}>
          Reset
        </button>
      </form>
    )
  }
  return <div>{around}</div>
}

export function Phone(props: FixtureProps) {
  return <MaskedFixture {...props} />
}

export interface ControlledProps extends FixtureProps {
  initial?: string
  next?: string
  frozen?: boolean
  onValueChange?: (value: string, details: any) => void
}

export function PhoneControlled(props: ControlledProps) {
  const { initial = '', next = '5551234567', frozen = false, onValueChange, ...rest } = props
  const [value, setValue] = React.useState(initial)
  const [revision, setRevision] = React.useState(0)
  return (
    <div data-revision={revision}>
      <button type="button" data-testid="set-value" onClick={() => setValue(next)}>
        Set value
      </button>
      <button
        type="button"
        data-testid="rerender"
        onClick={() => setRevision((current: number) => current + 1)}
      >
        Rerender
      </button>
      <MaskedFixture
        {...rest}
        rootProps={{
          value,
          onValueChange: (nextValue: string, details: any) => {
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

export function Tel(props: FixtureProps) {
  return (
    <MaskedFixture
      {...props}
      rootProps={{ mask: TEL_MASK, ...props.rootProps }}
      inputProps={{ type: 'tel', autoComplete: 'tel', ...props.inputProps }}
    />
  )
}

export function Card(props: FixtureProps) {
  return (
    <MaskedFixture
      label="Card number"
      description={null}
      customError
      {...props}
      rootProps={{ name: 'card', mask: cardMask, ...props.rootProps }}
      inputProps={{ autoComplete: 'cc-number', ...props.inputProps }}
      fieldProps={{
        validate: (value: unknown) =>
          typeof value === 'string' && value.length > 0 && !luhnValid(value)
            ? 'Enter a valid card number'
            : null,
        ...props.fieldProps,
      }}
    />
  )
}

export function Unstable(props: FixtureProps & { mask?: (value: string) => string }) {
  const { mask, ...rest } = props
  const [ownMask] = React.useState(() => mask ?? createUnstableMask())
  return (
    <MaskedFixture
      label="Reference"
      description={null}
      {...rest}
      rootProps={{ name: 'reference', mask: ownMask, ...rest.rootProps }}
      inputProps={{ autoComplete: 'off', ...rest.inputProps }}
    />
  )
}

export function Plate(props: FixtureProps) {
  return (
    <MaskedFixture
      label="Licence plate"
      description={null}
      {...props}
      rootProps={{ name: 'plate', mask: PLATE_MASK, tokens: PLATE_TOKENS, ...props.rootProps }}
      inputProps={{ autoComplete: 'off', ...props.inputProps }}
    />
  )
}

export function Code(props: FixtureProps) {
  return (
    <MaskedFixture
      label="Code"
      description={null}
      {...props}
      rootProps={{ name: 'code', mask: CODE_MASK, overwrite: true, ...props.rootProps }}
      inputProps={{ autoComplete: 'one-time-code', ...props.inputProps }}
    />
  )
}

export function ArrayMask(props: FixtureProps) {
  return (
    <MaskedFixture
      label="UK phone number"
      description={null}
      {...props}
      rootProps={{ name: 'uk-phone', mask: ARRAY_MASK, ...props.rootProps }}
      inputProps={{ autoComplete: 'tel', ...props.inputProps }}
    />
  )
}

export function InForm(props: FixtureProps) {
  return <MaskedFixture form="native" {...props} />
}

export function Required(props: FixtureProps) {
  return (
    <MaskedFixture
      form="base"
      errors
      {...props}
      rootProps={{ required: true, ...props.rootProps }}
    />
  )
}

export function Formatted(props: FixtureProps) {
  return <InForm {...props} rootProps={{ formValue: 'formatted', ...props.rootProps }} />
}

export function BlurFormat(props: FixtureProps) {
  return <MaskedFixture {...props} rootProps={{ formatOnBlur: true, ...props.rootProps }} />
}

export function ReadOnly(props: FixtureProps) {
  return <MaskedFixture {...props} rootProps={{ readOnly: true, ...props.rootProps }} />
}

export function Disabled(props: FixtureProps) {
  return <MaskedFixture {...props} rootProps={{ disabled: true, ...props.rootProps }} />
}

export function Rtl(props: FixtureProps) {
  return (
    <DirectionProvider direction="rtl">
      <div dir="rtl" data-testid="page">
        <MaskedFixture styled {...props} rootProps={{ dir: 'ltr', ...props.rootProps }} />
      </div>
    </DirectionProvider>
  )
}

export function Two(props: { first?: FixtureProps; second?: FixtureProps }) {
  return (
    <div>
      <InForm {...props.first} />
      <InForm suffix="-2" {...props.second} />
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
      {shown ? <MaskedFixture {...props} /> : null}
    </div>
  )
}

export const byTestId = (testId: string) => screen.getByTestId(testId)
export const root = (suffix = '') => screen.getByTestId(`root${suffix}`)
export const input = (suffix = '') => screen.getByTestId(`input${suffix}`) as HTMLInputElement
export const guide = (suffix = '') => screen.getByTestId(`guide${suffix}`)
export const field = (suffix = '') => screen.getByTestId(`field${suffix}`)
export const label = (suffix = '') => screen.getByTestId(`label${suffix}`)
export const description = (suffix = '') => screen.getByTestId(`description${suffix}`)
export const form = (suffix = '') => screen.getByTestId(`form${suffix}`) as HTMLFormElement
export const hidden = (suffix = '') => root(suffix).lastElementChild as HTMLInputElement
export const typedPart = (suffix = '') => guide(suffix).querySelector('[data-typed]') as HTMLElement
export const remainingPart = (suffix = '') =>
  guide(suffix).querySelector('[data-remaining]') as HTMLElement

export const selection = (element: HTMLInputElement) => [
  element.selectionStart,
  element.selectionEnd,
]

export const entries = (target: HTMLFormElement) => Array.from(new FormData(target).entries())

export const details = (spy: { mock: { calls: any[][] } }, call = -1) => spy.mock.calls.at(call)![1]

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

export async function select(element: HTMLInputElement, start: number, end = start) {
  await act(async () => {
    element.setSelectionRange(start, end)
  })
}

export async function caretAtEnd(element: HTMLInputElement) {
  await select(element, element.value.length)
}

const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!

export function setNativeValue(element: HTMLInputElement, text: string) {
  valueSetter.call(element, text)
}

export function transferOf(text: string): DataTransfer {
  const stub = {
    getData: (type: string) => (type === 'text/plain' ? text : ''),
    types: ['text/plain'],
  } as unknown as DataTransfer
  if (typeof DataTransfer === 'undefined') {
    return stub
  }
  const transfer = new DataTransfer()
  transfer.setData('text/plain', text)
  return transfer
}

export interface InputInit {
  data?: string | null
  dataTransfer?: DataTransfer | null
  cancelable?: boolean
  isComposing?: boolean
}

function inputEventOf(type: 'beforeinput' | 'input', inputType: string, init: InputInit) {
  const { data = null, dataTransfer = null, cancelable = type === 'beforeinput' } = init
  const realTransfer =
    dataTransfer != null &&
    typeof DataTransfer !== 'undefined' &&
    dataTransfer instanceof DataTransfer
  const event = new InputEvent(type, {
    bubbles: true,
    composed: true,
    cancelable,
    inputType,
    data,
    isComposing: init.isComposing ?? false,
    ...(realTransfer ? { dataTransfer } : {}),
  })
  if (dataTransfer && event.dataTransfer !== dataTransfer) {
    Object.defineProperty(event, 'dataTransfer', { value: dataTransfer })
  }
  return event
}

function wordStart(text: string, offset: number) {
  let index = offset
  while (index > 0 && !/[\p{L}\p{N}]/u.test(text[index - 1])) {
    index -= 1
  }
  while (index > 0 && /[\p{L}\p{N}]/u.test(text[index - 1])) {
    index -= 1
  }
  return index
}

function wordEnd(text: string, offset: number) {
  let index = offset
  while (index < text.length && !/[\p{L}\p{N}]/u.test(text[index])) {
    index += 1
  }
  while (index < text.length && /[\p{L}\p{N}]/u.test(text[index])) {
    index += 1
  }
  return index
}

export function applyNative(element: HTMLInputElement, inputType: string, init: InputInit) {
  const text = element.value
  const start = element.selectionStart ?? text.length
  const end = element.selectionEnd ?? start
  let from = start
  let to = end
  let inserted = ''
  if (inputType.startsWith('insert')) {
    inserted = init.data ?? init.dataTransfer?.getData('text/plain') ?? ''
  } else if (inputType.startsWith('delete')) {
    if (start === end) {
      if (inputType === 'deleteContentBackward') {
        from = Math.max(0, start - 1)
      } else if (inputType === 'deleteContentForward') {
        to = Math.min(text.length, end + 1)
      } else if (inputType === 'deleteWordBackward') {
        from = wordStart(text, start)
      } else if (inputType === 'deleteWordForward') {
        to = wordEnd(text, end)
      } else if (inputType.endsWith('Backward')) {
        from = 0
      } else if (inputType.endsWith('Forward')) {
        to = text.length
      }
    }
  } else {
    return
  }
  setNativeValue(element, text.slice(0, from) + inserted + text.slice(to))
  element.setSelectionRange(from + inserted.length, from + inserted.length)
}

export function dispatchBeforeInput(
  element: HTMLInputElement,
  inputType: string,
  init: InputInit = {},
) {
  return element.dispatchEvent(inputEventOf('beforeinput', inputType, init))
}

export async function beforeInput(
  element: HTMLInputElement,
  inputType: string,
  init: InputInit = {},
) {
  let allowed = true
  await act(async () => {
    allowed = dispatchBeforeInput(element, inputType, init)
  })
  return !allowed
}

export async function edit(element: HTMLInputElement, inputType: string, init: InputInit = {}) {
  let prevented = false
  await act(async () => {
    prevented = !dispatchBeforeInput(element, inputType, init)
    if (!prevented) {
      applyNative(element, inputType, init)
      element.dispatchEvent(inputEventOf('input', inputType, init))
    }
  })
  return prevented
}

export async function inputOnly(
  element: HTMLInputElement,
  text: string,
  inputType?: string,
  init: InputInit = {},
) {
  await act(async () => {
    setNativeValue(element, text)
    element.dispatchEvent(
      inputType === undefined
        ? new Event('input', { bubbles: true })
        : inputEventOf('input', inputType, init),
    )
  })
}

export async function keyDown(element: HTMLElement, init: KeyboardEventInit) {
  let allowed = true
  await act(async () => {
    allowed = element.dispatchEvent(
      new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }),
    )
  })
  return !allowed
}

export async function typeKeys(element: HTMLInputElement, text: string) {
  const prevented: boolean[] = []
  for (const key of Array.from(text)) {
    await act(async () => {
      const init = { key, bubbles: true, cancelable: true }
      if (element.dispatchEvent(new KeyboardEvent('keydown', init))) {
        const blocked = !dispatchBeforeInput(element, 'insertText', { data: key })
        prevented.push(blocked)
        if (!blocked) {
          applyNative(element, 'insertText', { data: key })
          element.dispatchEvent(inputEventOf('input', 'insertText', { data: key }))
        }
      }
      element.dispatchEvent(new KeyboardEvent('keyup', init))
    })
  }
  return prevented
}

const DELETE_TYPES: Record<string, string> = {
  Backspace: 'deleteContentBackward',
  Delete: 'deleteContentForward',
}

export async function pressDelete(element: HTMLInputElement, key: 'Backspace' | 'Delete') {
  let prevented = false
  await act(async () => {
    const init = { key, bubbles: true, cancelable: true }
    if (element.dispatchEvent(new KeyboardEvent('keydown', init))) {
      prevented = !dispatchBeforeInput(element, DELETE_TYPES[key])
      if (!prevented) {
        applyNative(element, DELETE_TYPES[key], {})
        element.dispatchEvent(inputEventOf('input', DELETE_TYPES[key], {}))
      }
    }
    element.dispatchEvent(new KeyboardEvent('keyup', init))
  })
  return prevented
}

export async function paste(
  element: HTMLInputElement,
  text: string,
  options: { via?: 'data' | 'transfer' } = {},
) {
  const via = options.via ?? 'data'
  let prevented = false
  await act(async () => {
    const event = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'clipboardData', { value: transferOf(text) })
    if (!element.dispatchEvent(event)) {
      prevented = true
      return
    }
    const init: InputInit =
      via === 'data' ? { data: text } : { data: null, dataTransfer: transferOf(text) }
    prevented = !dispatchBeforeInput(element, 'insertFromPaste', init)
    if (!prevented) {
      applyNative(element, 'insertFromPaste', init)
      element.dispatchEvent(inputEventOf('input', 'insertFromPaste', init))
    }
  })
  return prevented
}

export const undoKeys = (apple: boolean): KeyboardEventInit =>
  apple ? { key: 'z', code: 'KeyZ', metaKey: true } : { key: 'z', code: 'KeyZ', ctrlKey: true }

export const redoKeys = (apple: boolean): KeyboardEventInit => ({
  ...undoKeys(apple),
  key: 'Z',
  shiftKey: true,
})

export function composition(element: HTMLInputElement) {
  let base = ''
  let start = 0
  let end = 0
  return {
    async start() {
      base = element.value
      start = element.selectionStart ?? base.length
      end = element.selectionEnd ?? start
      await act(async () => {
        element.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: '' }))
      })
    },
    async update(text: string, options: { cancelable?: boolean } = {}) {
      let allowed = true
      await act(async () => {
        element.dispatchEvent(
          new CompositionEvent('compositionupdate', { bubbles: true, data: text }),
        )
        const init: InputInit = {
          data: text,
          isComposing: true,
          cancelable: options.cancelable ?? false,
        }
        allowed = dispatchBeforeInput(element, 'insertCompositionText', init)
        if (allowed) {
          setNativeValue(element, base.slice(0, start) + text + base.slice(end))
          element.setSelectionRange(start + text.length, start + text.length)
          element.dispatchEvent(inputEventOf('input', 'insertCompositionText', init))
        }
      })
      return !allowed
    },
    async end(data: string) {
      await act(async () => {
        element.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data }))
      })
    },
  }
}

export async function resetForm(target: HTMLFormElement) {
  await act(async () => {
    target.reset()
  })
  await afterTasks()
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

export function textWidth(element: HTMLElement, text: string) {
  const context = document.createElement('canvas').getContext('2d')!
  const style = getComputedStyle(element)
  context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  return context.measureText(text).width
}

export function textStart(element: HTMLElement) {
  const style = getComputedStyle(element)
  return (
    element.getBoundingClientRect().left +
    parseFloat(style.borderLeftWidth) +
    parseFloat(style.paddingLeft)
  )
}
