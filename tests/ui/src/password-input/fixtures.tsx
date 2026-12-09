import * as React from 'react'
import { PasswordInput } from '@base-ui/react/password-input'
import { act, screen } from '@mui/internal-test-utils'

/**
 * Shared by the Password Input suites. Upstream has no password input: the decisions in
 * `docs/design/log/password-input.md` are the spec, on top of section 5 of
 * `password-input-research.md`.
 *
 * `Password` writes the four parts (test ids `root`, `input`, `toggle`, `indicator`); the `*Props`
 * go to their part, and `around` adds buttons "before" and "after" outside the Root.
 * `ControlledPassword` holds `visible` in state and passes every change to `onVisibleChange` before
 * applying it. `LoginForm` puts one of them in a `<form>` that prevents the navigation, with a
 * submit and a reset button; `CAUSES` are the three hides that are not a Toggle press.
 */
export interface PasswordProps {
  rootProps?: Record<string, any>
  inputProps?: Record<string, any>
  toggleProps?: Record<string, any>
  indicatorProps?: Record<string, any>
  around?: boolean
}

export function Password(props: PasswordProps) {
  const {
    rootProps = {},
    inputProps = {},
    toggleProps = {},
    indicatorProps = {},
    around = false,
  } = props
  return (
    <div>
      {around ? (
        <button type="button" data-testid="before">
          before
        </button>
      ) : null}
      <PasswordInput.Root data-testid="root" {...rootProps}>
        <PasswordInput.Input data-testid="input" {...inputProps} />
        <PasswordInput.Toggle data-testid="toggle" {...toggleProps}>
          <PasswordInput.Indicator data-testid="indicator" {...indicatorProps} />
        </PasswordInput.Toggle>
      </PasswordInput.Root>
      {around ? (
        <button type="button" data-testid="after">
          after
        </button>
      ) : null}
    </div>
  )
}

export interface ControlledPasswordProps extends PasswordProps {
  initial?: boolean
  onVisibleChange?: (visible: boolean, details: any) => void
}

export function ControlledPassword(props: ControlledPasswordProps) {
  const { initial = false, onVisibleChange, rootProps = {}, ...rest } = props
  const [visible, setVisible] = React.useState(initial)
  return (
    <Password
      {...rest}
      rootProps={{
        ...rootProps,
        visible,
        onVisibleChange: (next: boolean, details: any) => {
          onVisibleChange?.(next, details)
          if (!details.isCanceled) {
            setVisible(next)
          }
        },
      }}
    />
  )
}

export interface LoginFormProps extends ControlledPasswordProps {
  controlled?: boolean
  formProps?: Record<string, any>
}

export function LoginForm(props: LoginFormProps) {
  const { controlled = false, formProps = {}, ...rest } = props
  const field = controlled ? (
    <ControlledPassword {...rest} />
  ) : (
    <Password {...rest} rootProps={{ onVisibleChange: rest.onVisibleChange, ...rest.rootProps }} />
  )
  return (
    <form
      data-testid="form"
      onSubmit={(event: Event) => {
        event.preventDefault()
      }}
      {...formProps}
    >
      {field}
      <button type="submit">submit</button>
      <button type="reset">reset</button>
    </form>
  )
}

export async function restorePage(persisted = true) {
  await act(() => {
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted }))
  })
}

export interface Cause {
  name: string
  reason: string
  eventType: string
  run(user: any): Promise<void>
}

export const CAUSES: Cause[] = [
  {
    name: 'the form submit',
    reason: 'form-submit',
    eventType: 'submit',
    run: (user) => user.click(screen.getByText('submit')),
  },
  {
    name: 'the form reset',
    reason: 'form-reset',
    eventType: 'reset',
    run: (user) => user.click(screen.getByText('reset')),
  },
  {
    name: 'a pageshow from the bfcache',
    reason: 'page-restore',
    eventType: 'pageshow',
    run: () => restorePage(),
  },
]

export const root = () => screen.getByTestId('root')
export const input = () => screen.getByTestId<HTMLInputElement>('input')
export const toggle = () => screen.getByTestId('toggle')
export const indicator = () => screen.getByTestId('indicator')

export const entries = () =>
  Array.from(new FormData(screen.getByTestId('form') as HTMLFormElement).entries())

export async function focus(element: HTMLElement) {
  await act(() => element.focus())
}

export async function select(
  element: HTMLInputElement,
  start: number,
  end: number,
  direction?: 'forward' | 'backward' | 'none',
) {
  await act(() => element.setSelectionRange(start, end, direction))
}

export const selection = (element: HTMLInputElement) => [
  element.selectionStart,
  element.selectionEnd,
  element.selectionDirection,
]

export async function wait(milliseconds: number) {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, milliseconds)
  })
}
