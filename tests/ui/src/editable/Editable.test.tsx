import { composingKey } from '../neutral/composingKey'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { Editable } from '@base-ui/react/editable'
import { Form } from '@base-ui/react/form'
import { createRenderer, isJSDOM } from '#test-utils'
import { shadowContainer } from '../neutral/shadow'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import * as React from 'react'
import { cancelledReset } from '../neutral/formReset'
import {
  InDialog,
  LABEL,
  NAME,
  NICKNAMES,
  NicknameTable,
  Page,
  Pair,
  Profile,
  announced,
  button,
  cell,
  clearTextSelection,
  composeAndConfirm,
  field,
  focus,
  input,
  label,
  preview,
  queryInput,
  queryPreview,
  queryTrigger,
  root,
  selectText,
  settle,
  status,
  trigger,
  typeInOneTask,
  wait,
} from './fixtures'

/**
 * The behavior tests of Editable. Upstream has no editable, so this file is the spec
 * (`docs/design/log/editable.md`: the 50 decisions, the API and the neutral suite plan, on top of
 * `editable-research.md`): it is written once in the neutral form and runs on every adapter and on
 * the React mirror.
 *
 * Parts are found by `data-testid` (`root`, `preview`, `input`, `edit-trigger`, `submit-trigger`,
 * `cancel-trigger`; `-first` and `-second` for two on one page), so a broken accessible name fails
 * its own test only. The default Editable holds "Jane Doe" in a Field labelled "Display name",
 * between an optional Before button and an After button; the app holds the value. Text reaches the
 * Input the ways a browser delivers it: typed keys, keys in one task, IME composition in Chrome's
 * and Safari's event orders, and a paste.
 */

const values = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.map((call) => call[0])
const details = (spy: { mock: { calls: any[][] } }, index = -1) => spy.mock.calls.at(index)![1]
const submitOnly = (event: Event) => event.preventDefault()
const refuse = (_value: string, eventDetails: any) => eventDetails.cancel()
const entries = () =>
  Array.from(new FormData(screen.getByTestId('form') as HTMLFormElement).entries())
const ALL_TRIGGERS = ['edit', 'submit', 'cancel'] as const
const SAVE_AND_CANCEL = ['submit', 'cancel'] as const

/** `CSS.supports` answers false for `field-sizing`, as before Chrome 123, Safari 26.2, Firefox 152. */
function stubFieldSizingUnsupported() {
  const supports = CSS.supports.bind(CSS)
  const spy = vi
    .spyOn(CSS, 'supports')
    .mockImplementation((...args: any[]) =>
      args.join(' ').includes('field-sizing') ? false : (supports as any)(...args),
    )
  onTestFinished(() => spy.mockRestore())
}

async function startEditing(user: any, id?: string) {
  expect(queryInput(id)).toBe(null)
  await user.click(preview(id))
  expect(input(id)).toHaveFocus()
}

/** The Profile in a form with a submit button. */
function InForm(props: {
  rootProps?: Record<string, any>
  onSubmit?: (event: Event) => void
  initial?: string
  uncontrolled?: boolean
}) {
  return (
    <form data-testid="form" onSubmit={props.onSubmit ?? submitOnly}>
      <Profile
        rootProps={props.rootProps}
        initial={props.initial}
        uncontrolled={props.uncontrolled}
      />
      <button type="submit">Submit</button>
    </form>
  )
}

/** The Profile with `actionsRef`, and buttons calling each action and printing its result. */
function WithActions(props: { rootProps?: Record<string, any> }) {
  const actionsRef = React.useRef<any>(null)
  const [result, setResult] = React.useState('')
  const call = (name: 'edit' | 'submit' | 'cancel') => () =>
    setResult(String(actionsRef.current[name]()))
  return (
    <div>
      <Profile rootProps={{ actionsRef, ...props.rootProps }} />
      <button
        type="button"
        onMouseDown={(event: Event) => event.preventDefault()}
        onClick={call('edit')}
      >
        Call edit
      </button>
      <button
        type="button"
        onMouseDown={(event: Event) => event.preventDefault()}
        onClick={call('submit')}
      >
        Call submit
      </button>
      <button
        type="button"
        onMouseDown={(event: Event) => event.preventDefault()}
        onClick={call('cancel')}
      >
        Call cancel
      </button>
      <output data-testid="result">{result}</output>
    </div>
  )
}

const result = () => screen.getByTestId('result').textContent

/** An app that keeps `editing` true after a commit, as while its save is pending. */
function PendingSave(props: { onValueChange: (...args: any[]) => void }) {
  const [editing, setEditing] = React.useState(false)
  return (
    <div>
      <Profile
        rootProps={{
          editing,
          onEditingChange: (next: boolean) => {
            if (next) {
              setEditing(true)
            }
          },
          onValueChange: props.onValueChange,
        }}
      />
      <button type="button">After</button>
    </div>
  )
}

/** The app holds the draft and upper-cases it. */
function UpperDraft(props: { onValueChange?: (...args: any[]) => void }) {
  const [text, setText] = React.useState('')
  return (
    <Profile
      rootProps={{
        inputValue: text,
        onInputValueChange: (next: string) => setText(next.toUpperCase()),
        onValueChange: props.onValueChange,
      }}
    />
  )
}

/**
 * A Disable button that disables the Root without taking focus from the Input (a pointer press
 * on it is prevented), so the edit is still open when the Root becomes disabled.
 */
function Disabler(props: { rootProps?: Record<string, any> }) {
  const [disabled, setDisabled] = React.useState(false)
  return (
    <div>
      <Profile rootProps={{ ...props.rootProps, disabled }} />
      <button
        type="button"
        onMouseDown={(event: Event) => event.preventDefault()}
        onClick={() => setDisabled(true)}
      >
        Disable
      </button>
    </div>
  )
}

/** `finalFocus` as a ref to, or a function returning, the Target button. */
function FinalFocusTarget(props: { as: 'ref' | 'function' }) {
  const ref = React.useRef<HTMLButtonElement>(null)
  const finalFocus = props.as === 'ref' ? ref : () => ref.current
  return (
    <div>
      <Profile rootProps={{ finalFocus }} />
      <button type="button" ref={ref}>
        Target
      </button>
    </div>
  )
}

describe('<Editable />', () => {
  const { render, renderToString } = createRenderer()

  describe('roles and names', () => {
    it('renders the Preview as a span with role="button" named by the Field label and its text', async () => {
      await render(<Page />)

      expect(preview().tagName).toBe('SPAN')
      expect(preview()).toHaveAttribute('role', 'button')
      expect(preview()).toHaveAttribute('tabindex', '0')
      expect(preview().textContent).toBe(NAME)
      expect(preview().getAttribute('aria-labelledby')).toBe(`${label().id} ${preview().id}`)
      expect(screen.getByRole('button', { name: `${LABEL} ${NAME}` })).toBe(preview())
    })

    it('names the Preview by its text alone outside a Field', async () => {
      await render(<Page options={{ field: false }} />)

      expect(screen.getByRole('button', { name: NAME })).toBe(preview())
    })

    it.each([
      { name: 'aria-label', props: { 'aria-label': 'Rename profile' } },
      { name: 'aria-labelledby', props: { 'aria-labelledby': 'outside-name' } },
    ])('an $name on the Preview wins over the Field label', async ({ props }) => {
      await render(
        <div>
          <span id="outside-name">Rename profile</span>
          <Page options={{ previewProps: props }} />
        </div>,
      )

      expect(screen.getByRole('button', { name: 'Rename profile' })).toBe(preview())
    })

    it('shows the placeholder with data-empty while the value is empty, and gives it to the Input', async () => {
      const { user } = await render(<Page initial="" rootProps={{ placeholder: 'Add a name' }} />)

      expect(preview().textContent).toBe('Add a name')
      expect(preview()).toHaveAttribute('data-empty')
      expect(root()).toHaveAttribute('data-empty')
      await startEditing(user)
      expect(input()).toHaveAttribute('placeholder', 'Add a name')
      expect(input()).toHaveAttribute('data-empty')
      await user.keyboard('Ada{Enter}')
      expect(preview().textContent).toBe('Ada')
      expect(preview()).not.toHaveAttribute('data-empty')
      expect(root()).not.toHaveAttribute('data-empty')
    })

    it("keeps the Input's own placeholder", async () => {
      const { user } = await render(
        <Page
          initial=""
          rootProps={{ placeholder: 'Add a name' }}
          options={{ inputProps: { placeholder: 'Type a name' } }}
        />,
      )

      await startEditing(user)
      expect(input()).toHaveAttribute('placeholder', 'Type a name')
    })

    it('renders the Preview as text with no role and no tabindex with activationMode="none"', async () => {
      await render(<Page rootProps={{ activationMode: 'none' }} options={{ triggers: ['edit'] }} />)

      expect(preview()).not.toHaveAttribute('role')
      expect(preview()).not.toHaveAttribute('tabindex')
      expect(preview().textContent).toBe(NAME)
    })

    it('renders the Preview as a native button with render={<button />} and nativeButton', async () => {
      const { user } = await render(
        <Page
          options={{ previewProps: { render: <button type="button" />, nativeButton: true } }}
        />,
      )

      expect(preview().tagName).toBe('BUTTON')
      expect(preview()).not.toHaveAttribute('role')
      expect(screen.getByRole('button', { name: `${LABEL} ${NAME}` })).toBe(preview())
      await startEditing(user)
    })

    it('names the Input by the Field label, with no aria-label of its own, and describes it by the description and the error', async () => {
      const { user } = await render(<Page options={{ description: true, error: true }} />)

      await startEditing(user)
      expect(input().tagName).toBe('INPUT')
      expect(input()).toHaveAttribute('type', 'text')
      expect(screen.getByRole('textbox', { name: LABEL })).toBe(input())
      expect(input()).not.toHaveAttribute('aria-label')
      expect(label()).toHaveAttribute('for', input().id)
      const describedBy = input().getAttribute('aria-describedby')!.split(' ')
      expect(describedBy).toContain(screen.getByTestId('description').id)
      expect(describedBy).toContain(screen.getByTestId('error').id)
    })

    it('describes the Preview by the Field description and error', async () => {
      await render(<Page options={{ description: true, error: true }} />)

      const describedBy = preview().getAttribute('aria-describedby')!.split(' ')
      expect(describedBy).toContain(screen.getByTestId('description').id)
      expect(describedBy).toContain(screen.getByTestId('error').id)
    })

    it('renders a textarea with render={<textarea />}, with no type', async () => {
      const { user } = await render(<Page options={{ textarea: true }} />)

      await startEditing(user)
      expect(input().tagName).toBe('TEXTAREA')
      expect(input()).not.toHaveAttribute('type')
      expect(screen.getByRole('textbox', { name: LABEL })).toBe(input())
    })

    it('names the triggers "Edit", "Save" and "Cancel" followed by the Field label', async () => {
      const { user } = await render(<Page options={{ triggers: ALL_TRIGGERS }} />)

      expect(screen.getByRole('button', { name: `Edit ${LABEL}` })).toBe(trigger('edit'))
      expect(trigger('edit')).toHaveAttribute('type', 'button')
      expect(trigger('edit').getAttribute('aria-labelledby')).toBe(
        `${trigger('edit').id} ${label().id}`,
      )
      await user.click(trigger('edit'))
      expect(input()).toHaveFocus()
      expect(screen.getByRole('button', { name: `Save ${LABEL}` })).toBe(trigger('submit'))
      expect(screen.getByRole('button', { name: `Cancel ${LABEL}` })).toBe(trigger('cancel'))
      expect(trigger('submit')).toHaveAttribute('type', 'button')
      expect(trigger('cancel')).toHaveAttribute('type', 'button')
    })

    it('names a trigger by its label alone outside a Field', async () => {
      await render(<Page options={{ field: false, triggers: ['edit'] }} />)

      expect(screen.getByRole('button', { name: 'Edit' })).toBe(trigger('edit'))
    })

    it('an aria-label on a trigger replaces the label text', async () => {
      await render(
        <Page
          options={{ triggers: ['edit'], triggerProps: { edit: { 'aria-label': 'Rename' } } }}
        />,
      )

      expect(screen.getByRole('button', { name: `Rename ${LABEL}` })).toBe(trigger('edit'))
    })

    it('takes the trigger names from labels', async () => {
      const { user } = await render(
        <Page
          rootProps={{ labels: { edit: 'Change', submit: 'Keep', cancel: 'Discard' } }}
          options={{ triggers: ALL_TRIGGERS }}
        />,
      )

      expect(screen.getByRole('button', { name: `Change ${LABEL}` })).toBe(trigger('edit'))
      await user.click(trigger('edit'))
      expect(screen.getByRole('button', { name: `Keep ${LABEL}` })).toBe(trigger('submit'))
      expect(screen.getByRole('button', { name: `Discard ${LABEL}` })).toBe(trigger('cancel'))
    })

    it('renders the EditTrigger while not editing, and the SubmitTrigger and CancelTrigger while editing', async () => {
      const { user } = await render(<Page options={{ triggers: ALL_TRIGGERS }} />)

      expect(trigger('edit')).toBeVisible()
      expect(queryTrigger('submit')).toBe(null)
      expect(queryTrigger('cancel')).toBe(null)
      await user.click(trigger('edit'))
      expect(queryTrigger('edit')).toBe(null)
      expect(trigger('submit')).toBeVisible()
      expect(trigger('cancel')).toBeVisible()
    })

    it("renders the status region as the Root's next sibling", async () => {
      await render(<Page />)

      expect(status()).toHaveAttribute('role', 'status')
      expect(status()).toHaveAttribute('aria-live', 'polite')
      expect(status()).toHaveAttribute('aria-atomic', 'true')
      expect(announced()).toBe('')
    })

    it('sets no aria-expanded, aria-pressed, aria-haspopup or aria-roledescription on the Preview', async () => {
      const { user } = await render(<Page />)

      await startEditing(user)
      await user.keyboard('{Escape}')
      expect(preview()).toHaveFocus()
      ;['aria-expanded', 'aria-pressed', 'aria-haspopup', 'aria-roledescription'].forEach(
        (name) => {
          expect(preview()).not.toHaveAttribute(name)
        },
      )
    })
  })

  describe('tab stops', () => {
    it('makes the Preview the only tab stop', async () => {
      const { user } = await render(<Page before />)

      await focus(button('Before'))
      await user.tab()
      expect(preview()).toHaveFocus()
      await user.tab()
      expect(button('After')).toHaveFocus()
    })

    it('moves the tab stop to the EditTrigger, with the Preview at tabindex="-1" and still a button', async () => {
      const { user } = await render(<Page before options={{ triggers: ['edit'] }} />)

      expect(preview()).toHaveAttribute('tabindex', '-1')
      expect(preview()).toHaveAttribute('role', 'button')
      await focus(button('Before'))
      await user.tab()
      expect(trigger('edit')).toHaveFocus()
      await user.tab()
      expect(button('After')).toHaveFocus()
    })

    it('disabled: the Preview keeps its role with aria-disabled and no tabindex, and the EditTrigger is disabled', async () => {
      const { user } = await render(
        <Page before rootProps={{ disabled: true }} options={{ triggers: ['edit'] }} />,
      )

      expect(preview()).toHaveAttribute('role', 'button')
      expect(preview()).toHaveAttribute('aria-disabled', 'true')
      expect(preview()).not.toHaveAttribute('tabindex')
      expect(trigger('edit')).toBeDisabled()
      expect(trigger('edit')).toHaveAttribute('data-disabled')
      await focus(button('Before'))
      await user.tab()
      expect(button('After')).toHaveFocus()
    })

    it('readOnly: the Preview keeps its tab stop with aria-disabled and data-readonly', async () => {
      const { user } = await render(<Page before rootProps={{ readOnly: true }} />)

      expect(preview()).toHaveAttribute('tabindex', '0')
      expect(preview()).toHaveAttribute('aria-disabled', 'true')
      expect(preview()).toHaveAttribute('data-readonly')
      expect(root()).toHaveAttribute('data-readonly')
      await focus(button('Before'))
      await user.tab()
      expect(preview()).toHaveFocus()
    })

    it('readOnly: the EditTrigger is aria-disabled, not disabled', async () => {
      await render(<Page rootProps={{ readOnly: true }} options={{ triggers: ['edit'] }} />)

      expect(trigger('edit')).toHaveAttribute('aria-disabled', 'true')
      expect(trigger('edit')).not.toBeDisabled()
    })
  })

  describe('activation', () => {
    it.each([
      { name: 'a click', run: async (user: any) => user.click(preview()) },
      {
        name: 'Enter',
        run: async (user: any) => {
          await focus(preview())
          await user.keyboard('{Enter}')
        },
      },
      {
        name: 'Space',
        run: async (user: any) => {
          await focus(preview())
          await user.keyboard(' ')
        },
      },
    ])('$name on the Preview starts an edit, reason trigger-press', async ({ run }) => {
      const onEditingChange = vi.fn()
      const { user } = await render(<Page rootProps={{ onEditingChange }} />)

      expect(queryInput()).toBe(null)
      await run(user)
      expect(input()).toHaveFocus()
      expect(values(onEditingChange)).toEqual([true])
      expect(details(onEditingChange).reason).toBe('trigger-press')
    })

    it.each([{ key: 'Enter' }, { key: ' ' }])(
      'prevents the keydown of "$key" on the Preview',
      async ({ key }) => {
        await render(<Page />)

        await focus(preview())
        expect(await fireEvent.keyDown(preview(), { key })).toBe(false)
      },
    )

    it('Space starts on keyup, not on keydown', async () => {
      const { user } = await render(<Page />)

      await focus(preview())
      await user.keyboard('[Space>]')
      expect(queryInput()).toBe(null)
      expect(preview()).toHaveFocus()
      await user.keyboard('[/Space]')
      expect(input()).toHaveFocus()
    })

    it('a pointerdown alone does not start; the click does', async () => {
      const { user } = await render(<Page />)

      await user.pointer({ keys: '[MouseLeft>]', target: preview() })
      expect(queryInput()).toBe(null)
      await user.pointer({ keys: '[/MouseLeft]', target: preview() })
      expect(input()).toHaveFocus()
    })

    it('a click that ends a text selection in the Preview does not start; with no selection it does', async () => {
      await render(<Page />)
      onTestFinished(clearTextSelection)

      selectText(preview())
      await fireEvent.click(preview())
      expect(queryInput()).toBe(null)
      clearTextSelection()
      await fireEvent.click(preview())
      expect(input()).toHaveFocus()
    })

    describe('activationMode="dblclick"', () => {
      const DBLCLICK = { activationMode: 'dblclick' }

      it('a single click focuses the Preview and starts nothing', async () => {
        const { user } = await render(<Page rootProps={DBLCLICK} />)

        await user.click(preview())
        expect(preview()).toHaveFocus()
        expect(queryInput()).toBe(null)
      })

      it('a double-click starts an edit, reason trigger-press', async () => {
        const onEditingChange = vi.fn()
        const { user } = await render(<Page rootProps={{ ...DBLCLICK, onEditingChange }} />)

        await user.dblClick(preview())
        expect(input()).toHaveFocus()
        expect(values(onEditingChange)).toEqual([true])
        expect(details(onEditingChange).reason).toBe('trigger-press')
      })

      it('Enter on the Preview starts an edit', async () => {
        const { user } = await render(<Page rootProps={DBLCLICK} />)

        await focus(preview())
        await user.keyboard('{Enter}')
        expect(input()).toHaveFocus()
      })
    })

    describe('activationMode="focus"', () => {
      it('Tab onto the Preview starts an edit, reason trigger-focus', async () => {
        const onEditingChange = vi.fn()
        const { user } = await render(
          <Page before rootProps={{ activationMode: 'focus', onEditingChange }} />,
        )

        await focus(button('Before'))
        expect(queryInput()).toBe(null)
        await user.tab()
        expect(input()).toHaveFocus()
        expect(values(onEditingChange)).toEqual([true])
        expect(details(onEditingChange).reason).toBe('trigger-focus')
      })

      it('the focus returned to the Preview after Escape does not start again', async () => {
        const onEditingChange = vi.fn()
        const { user } = await render(
          <Page before rootProps={{ activationMode: 'focus', onEditingChange }} />,
        )

        await focus(button('Before'))
        await user.tab()
        expect(input()).toHaveFocus()
        await user.keyboard('{Escape}')
        expect(preview()).toHaveFocus()
        await settle()
        expect(queryInput()).toBe(null)
        expect(values(onEditingChange)).toEqual([true, false])
      })
    })

    describe('activationMode="none"', () => {
      it('a click starts nothing; the EditTrigger does', async () => {
        const { user } = await render(
          <Page rootProps={{ activationMode: 'none' }} options={{ triggers: ['edit'] }} />,
        )

        await user.click(preview())
        expect(queryInput()).toBe(null)
        await user.click(trigger('edit'))
        expect(input()).toHaveFocus()
      })

      it('actionsRef.edit() starts an edit', async () => {
        const { user } = await render(<WithActions rootProps={{ activationMode: 'none' }} />)

        await user.click(preview())
        expect(queryInput()).toBe(null)
        await user.click(button('Call edit'))
        expect(input()).toHaveFocus()
      })
    })

    it('Enter and Space on the EditTrigger start an edit, reason trigger-press', async () => {
      const onEditingChange = vi.fn()
      const { user } = await render(
        <Page rootProps={{ onEditingChange }} options={{ triggers: ALL_TRIGGERS }} />,
      )

      await focus(trigger('edit'))
      await user.keyboard('{Enter}')
      expect(input()).toHaveFocus()
      await user.keyboard('{Escape}')
      expect(trigger('edit')).toHaveFocus()
      await user.keyboard(' ')
      expect(input()).toHaveFocus()
      expect(values(onEditingChange)).toEqual([true, false, true])
      expect(details(onEditingChange).reason).toBe('trigger-press')
    })
  })

  describe('starting', () => {
    it.each([
      { name: 'click', run: async () => fireEvent.click(preview()) },
      { name: 'keydown', run: async () => fireEvent.keyDown(preview(), { key: 'Enter' }) },
    ])('focuses the Input within the $name that starts the edit', async ({ name, run }) => {
      await render(<Page />)
      await focus(preview())
      let focusedDuringEvent: string | null | undefined = 'none'
      const listener = () => {
        focusedDuringEvent = (document.activeElement as HTMLElement | null)?.getAttribute(
          'data-testid',
        )
      }
      document.addEventListener(name, listener)
      onTestFinished(() => document.removeEventListener(name, listener))

      await run()
      expect(focusedDuringEvent).toBe('input')
      expect(input()).toHaveFocus()
    })

    it('selects the text of the Input when an edit starts', async () => {
      const { user } = await render(<Page />)

      await startEditing(user)
      expect(input().value).toBe(NAME)
      expect(input().selectionStart).toBe(0)
      expect(input().selectionEnd).toBe(NAME.length)
      await user.keyboard('Ada')
      expect(input().value).toBe('Ada')
    })

    it('selectOnFocus={false} puts the caret at the end', async () => {
      const { user } = await render(<Page rootProps={{ selectOnFocus: false }} />)

      await startEditing(user)
      expect(input().selectionStart).toBe(NAME.length)
      expect(input().selectionEnd).toBe(NAME.length)
      await user.keyboard(' Jr')
      expect(input().value).toBe(`${NAME} Jr`)
    })

    it('replaces the Preview by the Input while editing, with data-editing on the Root and the Input', async () => {
      const { user } = await render(<Page />)

      expect(preview()).toBeVisible()
      expect(root()).not.toHaveAttribute('data-editing')
      expect(preview()).not.toHaveAttribute('data-editing')
      await startEditing(user)
      expect(queryPreview()).toBe(null)
      expect(root()).toHaveAttribute('data-editing')
      expect(input()).toHaveAttribute('data-editing')
      expect(root().contains(input())).toBe(true)
    })

    it('starts each edit with the draft equal to the value: a canceled draft does not come back', async () => {
      const onInputValueChange = vi.fn()
      const { user } = await render(<Page rootProps={{ onInputValueChange }} />)

      await startEditing(user)
      await user.keyboard('Ada')
      expect(input().value).toBe('Ada')
      await user.keyboard('{Escape}')
      await startEditing(user)
      expect(input().value).toBe(NAME)
      expect(onInputValueChange.mock.calls.at(-1)![0]).toBe(NAME)
      expect(onInputValueChange.mock.calls.at(-1)![1].reason).toBe('none')
    })

    it('starts the next edit from the committed value', async () => {
      const { user } = await render(<Page />)

      await startEditing(user)
      await user.keyboard('Ada{Enter}')
      await startEditing(user)
      expect(input().value).toBe('Ada')
    })
  })

  describe('committing', () => {
    it('Enter commits once, reason keyboard, and does not submit the form', async () => {
      const onValueChange = vi.fn()
      const onSubmit = vi.fn(submitOnly)
      const { user } = await render(<InForm rootProps={{ onValueChange }} onSubmit={onSubmit} />)

      await startEditing(user)
      await user.keyboard('Ada Lovelace')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('{Enter}')
      expect(values(onValueChange)).toEqual(['Ada Lovelace'])
      expect(details(onValueChange).reason).toBe('keyboard')
      expect(onSubmit).not.toHaveBeenCalled()
      expect(preview().textContent).toBe('Ada Lovelace')
      await settle()
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('Shift+Enter in an input commits and does not submit the form', async () => {
      const onValueChange = vi.fn()
      const onSubmit = vi.fn(submitOnly)
      const { user } = await render(<InForm rootProps={{ onValueChange }} onSubmit={onSubmit} />)

      await startEditing(user)
      await user.keyboard('Ada{Shift>}{Enter}{/Shift}')
      expect(values(onValueChange)).toEqual(['Ada'])
      expect(onSubmit).not.toHaveBeenCalled()
    })

    it.each([
      { submitMode: 'enter', commits: true },
      { submitMode: 'both', commits: true },
      { submitMode: 'blur', commits: false },
      { submitMode: 'none', commits: false },
    ])(
      'Enter in an input is prevented with submitMode "$submitMode", and commits: $commits',
      async ({ submitMode, commits }) => {
        const onValueChange = vi.fn()
        const onSubmit = vi.fn(submitOnly)
        const { user } = await render(
          <InForm rootProps={{ submitMode, onValueChange }} onSubmit={onSubmit} />,
        )

        await startEditing(user)
        await user.keyboard('Ada')
        expect(await fireEvent.keyDown(input(), { key: 'Enter' })).toBe(false)
        expect(values(onValueChange)).toEqual(commits ? ['Ada'] : [])
        expect(queryInput() === null).toBe(commits)
        expect(onSubmit).not.toHaveBeenCalled()
      },
    )

    it('Enter in a textarea types a line break; Ctrl+Enter commits the text with LF line breaks', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Page rootProps={{ onValueChange }} options={{ textarea: true }} />,
      )

      await startEditing(user)
      await user.keyboard('Line one{Enter}Line two')
      expect(input()).toHaveFocus()
      expect(input().value).toBe('Line one\nLine two')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('{Control>}{Enter}{/Control}')
      expect(values(onValueChange)).toEqual(['Line one\nLine two'])
      expect(details(onValueChange).reason).toBe('keyboard')
      expect(preview().textContent).toBe('Line one\nLine two')
    })

    it.each([
      { name: 'Ctrl+Enter', keys: '{Control>}{Enter}{/Control}' },
      { name: 'Cmd+Enter', keys: '{Meta>}{Enter}{/Meta}' },
    ])('$name in a textarea commits', async ({ keys }) => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Page rootProps={{ onValueChange }} options={{ textarea: true }} />,
      )

      await startEditing(user)
      await user.keyboard('Ada')
      await user.keyboard(keys)
      expect(values(onValueChange)).toEqual(['Ada'])
      expect(queryInput()).toBe(null)
    })

    it('Ctrl+Enter in a textarea does nothing with submitMode "blur"', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Page rootProps={{ onValueChange, submitMode: 'blur' }} options={{ textarea: true }} />,
      )

      await startEditing(user)
      await user.keyboard('Ada{Control>}{Enter}{/Control}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input()).toHaveFocus()
    })

    it.each([{ order: 'chrome' as const }, { order: 'safari' as const }])(
      'confirming a composition with Enter ($order order) commits nothing; the next Enter commits once',
      async ({ order }) => {
        const onValueChange = vi.fn()
        const { user } = await render(<Page rootProps={{ onValueChange }} />)

        await startEditing(user)
        await user.keyboard('{Backspace}')
        expect(input().value).toBe('')
        await composeAndConfirm('にほん', order)
        expect(onValueChange).not.toHaveBeenCalled()
        expect(input()).toHaveFocus()
        expect(input().value).toBe('にほん')
        await user.keyboard('{Enter}')
        expect(values(onValueChange)).toEqual(['にほん'])
      },
    )

    it.each([
      { name: 'isComposing', init: { key: 'Escape', isComposing: true } },
      { name: 'keyCode 229', init: { key: 'Escape', keyCode: 229 } },
    ])('Escape with $name does not cancel', async ({ init }) => {
      const onEditingChange = vi.fn()
      const { user } = await render(<Page rootProps={{ onEditingChange }} />)

      await startEditing(user)
      await user.keyboard('Ada')
      expect(composingKey(input(), 'Escape')).toBe(true)
      expect(await fireEvent.keyDown(input(), init)).toBe(true)
      expect(input().value).toBe('Ada')
      expect(values(onEditingChange)).toEqual([true])
    })

    it('Space types a space', async () => {
      const { user } = await render(<Page />)

      await startEditing(user)
      await user.keyboard('Ada Lovelace')
      expect(input().value).toBe('Ada Lovelace')
      expect(input()).toHaveFocus()
    })

    it.each([{ name: 'uncontrolled' }, { name: 'controlled' }])(
      'keeps every key typed in one task with a $name draft',
      async ({ name }) => {
        const onValueChange = vi.fn()
        const { user } = await render(
          name === 'controlled' ? (
            <UpperDraft onValueChange={onValueChange} />
          ) : (
            <Page rootProps={{ onValueChange }} />
          ),
        )

        await startEditing(user)
        await typeInOneTask('ada lovelace')
        const typed = name === 'controlled' ? 'ADA LOVELACE' : 'ada lovelace'
        expect(input().value).toBe(typed)
        await user.keyboard('{Enter}')
        expect(values(onValueChange)).toEqual([typed])
      },
    )

    it('a paste inserts its text into the draft', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Page rootProps={{ onValueChange }} />)

      await startEditing(user)
      await user.paste('Ada')
      expect(input().value).toBe('Ada')
      await user.keyboard('{Enter}')
      expect(values(onValueChange)).toEqual(['Ada'])
    })

    it.each([{ submitMode: 'both' }, { submitMode: 'blur' }])(
      'a blur commits with submitMode "$submitMode", reason input-blur',
      async ({ submitMode }) => {
        const onValueChange = vi.fn()
        const { user } = await render(<Page rootProps={{ submitMode, onValueChange }} />)

        await startEditing(user)
        await user.keyboard('Ada')
        await user.click(button('After'))
        expect(button('After')).toHaveFocus()
        expect(values(onValueChange)).toEqual(['Ada'])
        expect(details(onValueChange).reason).toBe('input-blur')
        expect(preview().textContent).toBe('Ada')
      },
    )

    it.each([{ submitMode: 'enter' }, { submitMode: 'none' }])(
      'a blur keeps the edit open with its draft with submitMode "$submitMode"',
      async ({ submitMode }) => {
        const onValueChange = vi.fn()
        const onEditingChange = vi.fn()
        const { user } = await render(
          <Page rootProps={{ submitMode, onValueChange, onEditingChange }} />,
        )

        await startEditing(user)
        await user.keyboard('Ada')
        await user.click(button('After'))
        expect(button('After')).toHaveFocus()
        expect(input().value).toBe('Ada')
        expect(onValueChange).not.toHaveBeenCalled()
        expect(values(onEditingChange)).toEqual([true])
      },
    )

    it('Tab from the Input to the SubmitTrigger is not a blur', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Page rootProps={{ onValueChange }} options={{ triggers: ALL_TRIGGERS }} />,
      )

      await user.click(trigger('edit'))
      await user.keyboard('Ada')
      await user.tab()
      expect(trigger('submit')).toHaveFocus()
      expect(input().value).toBe('Ada')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.tab()
      expect(trigger('cancel')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
      await user.tab()
      expect(button('After')).toHaveFocus()
      expect(values(onValueChange)).toEqual(['Ada'])
    })

    it('the SubmitTrigger commits, reason submit-press', async () => {
      const onValueChange = vi.fn()
      const onEditingChange = vi.fn()
      const { user } = await render(
        <Page
          rootProps={{ onValueChange, onEditingChange }}
          options={{ triggers: SAVE_AND_CANCEL }}
        />,
      )

      await startEditing(user)
      await user.keyboard('Ada')
      await user.click(trigger('submit'))
      expect(values(onValueChange)).toEqual(['Ada'])
      expect(details(onValueChange).reason).toBe('submit-press')
      expect(details(onEditingChange).reason).toBe('submit-press')
      expect(preview().textContent).toBe('Ada')
    })

    it('an unchanged draft ends the edit without onValueChange', async () => {
      const onValueChange = vi.fn()
      const onEditingChange = vi.fn()
      const { user } = await render(<Page rootProps={{ onValueChange, onEditingChange }} />)

      await startEditing(user)
      await user.keyboard('{Enter}')
      expect(queryInput()).toBe(null)
      expect(values(onEditingChange)).toEqual([true, false])
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('a draft typed back to the value ends the edit without onValueChange', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Page rootProps={{ onValueChange }} />)

      await startEditing(user)
      await user.keyboard(`Ada{Control>}a{/Control}${NAME}{Enter}`)
      expect(queryInput()).toBe(null)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('one session commits once: a second Enter and the blur after a commit do nothing', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<PendingSave onValueChange={onValueChange} />)

      await startEditing(user)
      await user.keyboard('Ada{Enter}')
      expect(values(onValueChange)).toEqual(['Ada'])
      expect(queryInput()).not.toBe(null)
      await focus(input())
      await user.keyboard('{Enter}')
      await user.click(button('After'))
      expect(button('After')).toHaveFocus()
      await settle()
      expect(values(onValueChange)).toEqual(['Ada'])
    })

    it('moving from one Editable to another commits the first and starts the second', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Pair rootProps={{ onValueChange }} />)

      await startEditing(user, 'first')
      await user.keyboard('Ada')
      await user.click(preview('second'))
      expect(input('second')).toHaveFocus()
      expect(input('second').value).toBe('John Roe')
      expect(queryInput('first')).toBe(null)
      expect(preview('first').textContent).toBe('Ada')
      expect(values(onValueChange)).toEqual(['Ada'])
    })

    it('inside a Dialog, Enter commits and the Dialog stays open', async () => {
      const onValueChange = vi.fn()
      const onOpenChange = vi.fn()
      const { user } = await render(
        <InDialog rootProps={{ onValueChange }} onOpenChange={onOpenChange} />,
      )

      await startEditing(user)
      await user.keyboard('Ada{Enter}')
      expect(values(onValueChange)).toEqual(['Ada'])
      expect(preview()).toHaveFocus()
      await settle()
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(screen.getByTestId('dialog')).toBeVisible()
    })

    it('inside a Dialog, a blur to a button in it commits', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<InDialog rootProps={{ onValueChange }} />)

      await startEditing(user)
      await user.keyboard('Ada')
      await user.click(button('Other'))
      expect(values(onValueChange)).toEqual(['Ada'])
      expect(details(onValueChange).reason).toBe('input-blur')
    })
  })

  describe('cancelling', () => {
    it('Escape restores the value, reason escape-key, calling preventDefault', async () => {
      const onValueChange = vi.fn()
      const onEditingChange = vi.fn()
      const { user } = await render(<Page rootProps={{ onValueChange, onEditingChange }} />)

      await startEditing(user)
      await user.keyboard('Ada')
      expect(await fireEvent.keyDown(input(), { key: 'Escape' })).toBe(false)
      expect(queryInput()).toBe(null)
      expect(preview().textContent).toBe(NAME)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(values(onEditingChange)).toEqual([true, false])
      expect(details(onEditingChange).reason).toBe('escape-key')
    })

    it('Escape stops the keydown from reaching an ancestor', async () => {
      const onKeyDown = vi.fn()
      const { user } = await render(
        <div onKeyDown={onKeyDown}>
          <Profile />
        </div>,
      )

      await startEditing(user)
      await user.keyboard('a')
      expect(onKeyDown).toHaveBeenCalled()
      onKeyDown.mockClear()
      await user.keyboard('{Escape}')
      expect(queryInput()).toBe(null)
      expect(onKeyDown).not.toHaveBeenCalled()
    })

    it('Escape restores an empty value', async () => {
      const { user } = await render(<Page initial="" rootProps={{ placeholder: 'Add a name' }} />)

      await startEditing(user)
      await user.keyboard('Ada{Escape}')
      expect(preview()).toHaveAttribute('data-empty')
      expect(preview().textContent).toBe('Add a name')
    })

    it('Escape from defaultEditing restores the value', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Page rootProps={{ defaultEditing: true, onValueChange }} />)

      expect(queryPreview()).toBe(null)
      await user.click(input())
      await user.keyboard('{Control>}a{/Control}Ada{Escape}')
      expect(preview().textContent).toBe(NAME)
      expect(preview()).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('Escape inside a Dialog cancels the edit and leaves the Dialog open', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<InDialog onOpenChange={onOpenChange} />)

      await startEditing(user)
      await user.keyboard('Ada{Escape}')
      expect(queryInput()).toBe(null)
      expect(preview().textContent).toBe(NAME)
      await settle()
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(screen.getByTestId('dialog')).toBeVisible()
    })

    it('allowPropagation() on the Escape lets the Dialog close', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(
        <InDialog
          onOpenChange={onOpenChange}
          rootProps={{
            onEditingChange: (_editing: boolean, eventDetails: any) => {
              if (eventDetails.reason === 'escape-key') {
                eventDetails.allowPropagation()
              }
            },
          }}
        />,
      )

      await startEditing(user)
      await user.keyboard('Ada{Escape}')
      expect(onOpenChange).toHaveBeenCalled()
      expect(onOpenChange.mock.calls.at(-1)![0]).toBe(false)
    })

    it('the CancelTrigger restores the value, reason cancel-press', async () => {
      const onValueChange = vi.fn()
      const onEditingChange = vi.fn()
      const { user } = await render(
        <Page
          rootProps={{ onValueChange, onEditingChange }}
          options={{ triggers: SAVE_AND_CANCEL }}
        />,
      )

      await startEditing(user)
      await user.keyboard('Ada')
      await user.click(trigger('cancel'))
      expect(queryInput()).toBe(null)
      expect(preview().textContent).toBe(NAME)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(details(onEditingChange).reason).toBe('cancel-press')
    })

    it.each([{ name: 'submit' as const }, { name: 'cancel' as const }])(
      'a mousedown on the $name trigger is prevented and keeps focus in the Input',
      async ({ name }) => {
        const onValueChange = vi.fn()
        const { user } = await render(
          <Page rootProps={{ onValueChange }} options={{ triggers: SAVE_AND_CANCEL }} />,
        )

        await startEditing(user)
        await user.keyboard('Ada')
        expect(await fireEvent.mouseDown(trigger(name))).toBe(false)
        await user.pointer({ keys: '[MouseLeft>]', target: trigger(name) })
        expect(input()).toHaveFocus()
        expect(input().value).toBe('Ada')
        expect(onValueChange).not.toHaveBeenCalled()
        await user.pointer({ keys: '[/MouseLeft]', target: trigger(name) })
        expect(queryInput()).toBe(null)
        expect(values(onValueChange)).toEqual(name === 'submit' ? ['Ada'] : [])
      },
    )
  })

  describe('focus after the end', () => {
    it.each([
      { name: 'Enter', run: async (user: any) => user.keyboard('{Enter}') },
      { name: 'Escape', run: async (user: any) => user.keyboard('{Escape}') },
      { name: 'the SubmitTrigger', run: async (user: any) => user.click(trigger('submit')) },
      { name: 'the CancelTrigger', run: async (user: any) => user.click(trigger('cancel')) },
    ])('$name returns focus to the Preview', async ({ run }) => {
      const { user } = await render(<Page options={{ triggers: SAVE_AND_CANCEL }} />)

      await startEditing(user)
      await user.keyboard('Ada')
      await run(user)
      expect(queryInput()).toBe(null)
      expect(preview()).toHaveFocus()
    })

    it.each([
      { name: 'actionsRef.submit()', action: 'Call submit' },
      { name: 'actionsRef.cancel()', action: 'Call cancel' },
    ])('$name returns focus to the Preview', async ({ action }) => {
      const { user } = await render(<WithActions />)

      await startEditing(user)
      await user.keyboard('Ada')
      await user.click(button(action))
      expect(queryInput()).toBe(null)
      expect(preview()).toHaveFocus()
    })

    it.each([
      { name: 'Enter', key: '{Enter}' },
      { name: 'Escape', key: '{Escape}' },
    ])('$name returns focus to the EditTrigger when there is one', async ({ key }) => {
      const { user } = await render(<Page options={{ triggers: ALL_TRIGGERS }} />)

      await user.click(trigger('edit'))
      expect(input()).toHaveFocus()
      await user.keyboard(`Ada${key}`)
      expect(trigger('edit')).toHaveFocus()
    })

    it('a blur leaves focus where it went', async () => {
      const { user } = await render(<Page />)

      await startEditing(user)
      await user.keyboard('Ada')
      await user.click(button('After'))
      await settle()
      expect(button('After')).toHaveFocus()
    })

    it('finalFocus={false} moves no focus', async () => {
      const { user } = await render(<Page rootProps={{ finalFocus: false }} />)

      await startEditing(user)
      await user.keyboard('Ada{Enter}')
      expect(queryInput()).toBe(null)
      await settle()
      expect(preview()).not.toHaveFocus()
      expect(document.activeElement).toBe(document.body)
    })

    it.each([{ as: 'ref' as const }, { as: 'function' as const }])(
      'finalFocus as a $as focuses that element',
      async ({ as }) => {
        const { user } = await render(<FinalFocusTarget as={as} />)

        await startEditing(user)
        await user.keyboard('Ada{Enter}')
        expect(button('Target')).toHaveFocus()
        expect(preview().textContent).toBe('Ada')
      },
    )
  })

  describe('refusals', () => {
    it('cancel() in onValueChange keeps the edit open with the draft, focus in the Input, and marks the Input', async () => {
      const onValueChange = vi.fn(refuse)
      const { user } = await render(<Page rootProps={{ onValueChange }} />)

      await startEditing(user)
      await user.keyboard('Ada')
      expect(input()).not.toHaveAttribute('aria-invalid')
      expect(input()).not.toHaveAttribute('data-rejected')
      await user.keyboard('{Enter}')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(input()).toHaveFocus()
      expect(input().value).toBe('Ada')
      expect(input()).toHaveAttribute('aria-invalid', 'true')
      expect(input()).toHaveAttribute('data-rejected')
      expect(queryPreview()).toBe(null)
    })

    it('a refusal does not make the Field invalid', async () => {
      const { user } = await render(<Page rootProps={{ onValueChange: refuse }} />)

      await startEditing(user)
      await user.keyboard('Ada{Enter}')
      expect(input()).toHaveAttribute('data-rejected')
      expect(field()).not.toHaveAttribute('data-invalid')
    })

    it('aria-invalid and data-rejected stay until the text changes', async () => {
      const { user } = await render(<Page rootProps={{ onValueChange: refuse }} />)

      await startEditing(user)
      await user.keyboard('Ada{Enter}')
      expect(input()).toHaveAttribute('data-rejected')
      await user.keyboard('{ArrowLeft}')
      expect(input()).toHaveAttribute('aria-invalid', 'true')
      expect(input()).toHaveAttribute('data-rejected')
      await user.keyboard('x')
      expect(input()).not.toHaveAttribute('aria-invalid')
      expect(input()).not.toHaveAttribute('data-rejected')
    })

    it('after a refused blur, focus is not pulled back and the edit stays open', async () => {
      const onValueChange = vi.fn(refuse)
      const { user } = await render(<Page rootProps={{ onValueChange }} />)

      await startEditing(user)
      await user.keyboard('Ada')
      await user.click(button('After'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      await settle()
      expect(button('After')).toHaveFocus()
      expect(input().value).toBe('Ada')
      expect(input()).toHaveAttribute('data-rejected')
    })

    it('required refuses an empty draft without calling onValueChange', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Page rootProps={{ required: true, onValueChange }} />)

      await startEditing(user)
      expect(input()).toHaveAttribute('aria-required', 'true')
      await user.keyboard('{Backspace}{Enter}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input()).toHaveFocus()
      expect(input()).toHaveAttribute('data-rejected')
      await user.keyboard('Ada{Enter}')
      expect(values(onValueChange)).toEqual(['Ada'])
    })

    it('an empty draft is committed when the Editable is not required', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Page rootProps={{ onValueChange }} />)

      await startEditing(user)
      await user.keyboard('{Backspace}{Enter}')
      expect(values(onValueChange)).toEqual([''])
    })

    it('pattern on the Input refuses a draft that does not match', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Page rootProps={{ onValueChange }} options={{ inputProps: { pattern: '[A-Za-z ]+' } }} />,
      )

      await startEditing(user)
      await user.keyboard('R2D2{Enter}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input()).toHaveAttribute('data-rejected')
      await user.keyboard('{Control>}a{/Control}Artoo{Enter}')
      expect(values(onValueChange)).toEqual(['Artoo'])
    })

    it('a custom validity on the Input refuses the commit', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Page
          rootProps={{ onValueChange }}
          options={{
            inputProps: {
              onInput: (event: Event) => {
                const target = event.currentTarget as HTMLInputElement
                target.setCustomValidity(/\d/.test(target.value) ? 'No digits, please' : '')
              },
            },
          }}
        />,
      )

      await startEditing(user)
      await user.keyboard('R2{Enter}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input()).toHaveAttribute('data-rejected')
      await user.keyboard('{Backspace}{Enter}')
      expect(values(onValueChange)).toEqual(['R'])
    })

    it.skipIf(isJSDOM)(
      'minLength on the Input refuses a shorter draft typed by the user',
      async () => {
        const onValueChange = vi.fn()
        const { user } = await render(
          <Page rootProps={{ onValueChange }} options={{ inputProps: { minLength: 3 } }} />,
        )
        const { userEvent: browserUser } = await import('vitest/browser')

        await startEditing(user)
        await act(async () => browserUser.keyboard('Al'))
        expect(input().value).toBe('Al')
        await act(async () => browserUser.keyboard('{Enter}'))
        expect(onValueChange).not.toHaveBeenCalled()
        expect(input()).toHaveAttribute('data-rejected')
        await act(async () => browserUser.keyboard('i{Enter}'))
        expect(values(onValueChange)).toEqual(['Ali'])
      },
    )

    it('shows a value longer than maxLength in full and lets it be shortened', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Page
          initial="Jane Doe Smith"
          rootProps={{ onValueChange, selectOnFocus: false }}
          options={{ inputProps: { maxLength: 8 } }}
        />,
      )

      await startEditing(user)
      expect(input().value).toBe('Jane Doe Smith')
      await user.keyboard('{Backspace}')
      expect(input().value).toBe('Jane Doe Smit')
    })
  })

  describe('announcements', () => {
    it('announces "Not saved" for a refusal without a validationMessage', async () => {
      const { user } = await render(<Page rootProps={{ onValueChange: refuse }} />)

      await startEditing(user)
      await user.keyboard('Ada{Enter}')
      expect(input().validationMessage).toBe('')
      await waitFor(() => {
        expect(announced()).toBe('Not saved')
      })
    })

    it("announces the Input's validationMessage for a refusal", async () => {
      const { user } = await render(
        <Page
          options={{
            inputProps: {
              onInput: (event: Event) => {
                const target = event.currentTarget as HTMLInputElement
                target.setCustomValidity(/\d/.test(target.value) ? 'No digits, please' : '')
              },
            },
          }}
        />,
      )

      await startEditing(user)
      await user.keyboard('R2{Enter}')
      await waitFor(() => {
        expect(announced()).toBe('No digits, please')
      })
    })

    it('announces a required refusal', async () => {
      const { user } = await render(<Page rootProps={{ required: true }} />)

      await startEditing(user)
      await user.keyboard('{Backspace}{Enter}')
      const expected = input().validationMessage || 'Not saved'
      await waitFor(() => {
        expect(announced()).toBe(expected)
      })
    })

    it('starting, committing and cancelling announce nothing', async () => {
      const { user } = await render(<Page />)

      await startEditing(user)
      await user.keyboard('Ada{Escape}')
      await startEditing(user)
      await user.keyboard('Ada{Enter}')
      expect(preview().textContent).toBe('Ada')
      await settle()
      expect(announced()).toBe('')
    })

    it('changes the region text when the same refusal is announced twice', async () => {
      const { user } = await render(<Page rootProps={{ onValueChange: refuse }} />)

      await startEditing(user)
      await user.keyboard('Ada{Enter}')
      await waitFor(() => {
        expect(announced()).toBe('Not saved')
      })
      await settle()
      const records: MutationRecord[] = []
      const observer = new MutationObserver((mutations) => records.push(...mutations))
      observer.observe(status(), { subtree: true, childList: true, characterData: true })
      onTestFinished(() => observer.disconnect())

      await user.keyboard('{Enter}')
      await settle()
      records.push(...observer.takeRecords())
      expect(records.length).toBeGreaterThan(0)
      expect(announced()).toBe('Not saved')
    })

    it('replaces the refusal text through labels; an undefined override is ignored', async () => {
      const { user } = await render(
        <Page
          rootProps={{
            labels: { rejected: 'Name kept', edit: undefined },
            onValueChange: refuse,
          }}
          options={{ triggers: ['edit'] }}
        />,
      )

      expect(screen.getByRole('button', { name: `Edit ${LABEL}` })).toBe(trigger('edit'))
      await user.click(trigger('edit'))
      await user.keyboard('Ada{Enter}')
      await waitFor(() => {
        expect(announced()).toBe('Name kept')
      })
    })
  })

  describe('controlled state', () => {
    it('follows a controlled value', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(
        <Profile rootProps={{ value: 'Ada', onValueChange }} />,
      )

      expect(preview().textContent).toBe('Ada')
      await startEditing(user)
      await user.keyboard('Grace{Enter}')
      expect(values(onValueChange)).toEqual(['Grace'])
      expect(preview().textContent).toBe('Ada')
      await setProps({ rootProps: { value: 'Grace', onValueChange } })
      expect(preview().textContent).toBe('Grace')
    })

    it('cancel() in onInputValueChange keeps the previous text in the Input', async () => {
      const onInputValueChange = vi.fn((text: string, eventDetails: any) => {
        if (/\d/.test(text)) {
          eventDetails.cancel()
        }
      })
      const { user } = await render(<Page rootProps={{ onInputValueChange }} />)

      await startEditing(user)
      await user.keyboard('R2D2')
      expect(input().value).toBe('RD')
      expect(onInputValueChange.mock.calls.at(-1)![1].reason).toBe('input-change')
    })

    it('a controlled inputValue is what the Input shows', async () => {
      const { user } = await render(<UpperDraft />)

      await startEditing(user)
      await user.keyboard('ada')
      expect(input().value).toBe('ADA')
    })

    it('a controlled editing opens and closes the edit, each opening with the draft equal to the value', async () => {
      const onEditingChange = vi.fn()
      const rootProps = { submitMode: 'none', onEditingChange }
      const { user, setProps } = await render(
        <Profile rootProps={{ ...rootProps, editing: false }} />,
      )

      await user.click(preview())
      expect(values(onEditingChange)).toEqual([true])
      expect(queryInput()).toBe(null)
      await setProps({ rootProps: { ...rootProps, editing: true } })
      expect(input().value).toBe(NAME)
      expect(queryPreview()).toBe(null)
      await user.click(input())
      await user.keyboard('{Control>}a{/Control}Ada')
      await act(async () => {
        input().blur()
      })
      expect(input().value).toBe('Ada')
      await setProps({ rootProps: { ...rootProps, editing: false } })
      expect(queryInput()).toBe(null)
      expect(preview().textContent).toBe(NAME)
      await setProps({ rootProps: { ...rootProps, editing: true } })
      expect(input().value).toBe(NAME)
    })

    it('cancel() in onEditingChange keeps the edit from starting', async () => {
      const onEditingChange = vi.fn((_editing: boolean, eventDetails: any) => eventDetails.cancel())
      const { user } = await render(<Page rootProps={{ onEditingChange }} />)

      await user.click(preview())
      expect(onEditingChange).toHaveBeenCalledTimes(1)
      expect(queryInput()).toBe(null)
      expect(preview()).toBeVisible()
    })

    it('cancel() in onEditingChange keeps the edit from ending', async () => {
      const onEditingChange = vi.fn((editing: boolean, eventDetails: any) => {
        if (!editing) {
          eventDetails.cancel()
        }
      })
      const { user } = await render(<Page rootProps={{ onEditingChange }} />)

      await startEditing(user)
      await user.keyboard('Ada{Escape}')
      expect(values(onEditingChange)).toEqual([true, false])
      expect(input()).toHaveFocus()
      expect(input().value).toBe('Ada')
    })
  })

  describe('prop: actionsRef', () => {
    it('edit(), submit() and cancel() return whether they changed anything', async () => {
      const onValueChange = vi.fn()
      const onEditingChange = vi.fn()
      const { user } = await render(<WithActions rootProps={{ onValueChange, onEditingChange }} />)

      await user.click(button('Call submit'))
      expect(result()).toBe('false')
      await user.click(button('Call cancel'))
      expect(result()).toBe('false')
      await user.click(button('Call edit'))
      expect(result()).toBe('true')
      expect(input()).toHaveFocus()
      expect(details(onEditingChange).reason).toBe('imperative-action')
      await user.click(button('Call edit'))
      expect(result()).toBe('false')
      await user.keyboard('Ada')
      await user.click(button('Call submit'))
      expect(result()).toBe('true')
      expect(values(onValueChange)).toEqual(['Ada'])
      expect(details(onValueChange).reason).toBe('imperative-action')
      await user.click(button('Call edit'))
      await user.keyboard('Grace')
      await user.click(button('Call cancel'))
      expect(result()).toBe('true')
      expect(details(onEditingChange).reason).toBe('imperative-action')
      expect(preview().textContent).toBe('Ada')
      expect(values(onEditingChange)).toEqual([true, false, true, false])
    })
  })

  describe('form and Field', () => {
    it('renders one hidden input with the committed value under name, and none for the draft', async () => {
      const { user } = await render(<InForm rootProps={{ name: 'displayName' }} />)

      expect(entries()).toEqual([['displayName', NAME]])
      await startEditing(user)
      await user.keyboard('Ada')
      expect(input()).not.toHaveAttribute('name')
      expect(entries()).toEqual([['displayName', NAME]])
      await user.keyboard('{Enter}')
      expect(entries()).toEqual([['displayName', 'Ada']])
    })

    it('submits nothing without a name', async () => {
      await render(<InForm />)

      expect(entries()).toEqual([])
    })

    it('passes form through to the hidden input', async () => {
      await render(
        <div>
          <form data-testid="form" id="profile-form" />
          <Profile rootProps={{ name: 'displayName', form: 'profile-form' }} />
        </div>,
      )

      expect(entries()).toEqual([['displayName', NAME]])
    })

    it.each([
      { submitMode: 'both', posted: 'Ada' },
      { submitMode: 'enter', posted: NAME },
    ])(
      'a submit while editing with submitMode "$submitMode" posts "$posted"',
      async ({ submitMode, posted }) => {
        const posts: any[] = []
        const onSubmit = vi.fn((event: Event) => {
          event.preventDefault()
          posts.push(Array.from(new FormData(event.target as HTMLFormElement).entries()))
        })
        const { user } = await render(
          <InForm rootProps={{ name: 'displayName', submitMode }} onSubmit={onSubmit} />,
        )

        await startEditing(user)
        await user.keyboard('Ada')
        await user.click(button('Submit'))
        expect(onSubmit).toHaveBeenCalledTimes(1)
        expect(posts).toEqual([[['displayName', posted]]])
      },
    )

    it.each([
      { name: 'the Preview', triggers: false, target: () => preview() },
      { name: 'the EditTrigger', triggers: true, target: () => trigger('edit') },
    ])(
      'required blocks an empty submit, marks the Field invalid and focuses $name',
      async ({ triggers, target }) => {
        const onSubmit = vi.fn(submitOnly)
        const { user } = await render(
          <Form onSubmit={onSubmit}>
            <Profile
              initial=""
              rootProps={{ name: 'displayName', required: true }}
              options={{ field: { name: 'displayName' }, triggers: triggers ? ['edit'] : false }}
            />
            <button type="submit">Submit</button>
          </Form>,
        )

        expect(field()).not.toHaveAttribute('data-invalid')
        await user.click(button('Submit'))
        expect(onSubmit).not.toHaveBeenCalled()
        expect(field()).toHaveAttribute('data-invalid')
        expect(root()).toHaveAttribute('data-invalid')
        expect(target()).toHaveFocus()
        await user.keyboard('{Enter}')
        expect(input()).toHaveFocus()
        expect(input()).toHaveAttribute('aria-invalid', 'true')
        await user.keyboard('Ada{Enter}')
        await user.click(button('Submit'))
        expect(onSubmit).toHaveBeenCalledTimes(1)
        expect(field()).not.toHaveAttribute('data-invalid')
      },
    )

    it('the Field validate receives the committed string, never the draft', async () => {
      const validate = vi.fn((value: unknown) => (value === 'Ada' ? 'Taken' : null))
      const { user } = await render(
        <Page options={{ field: { validate, validationMode: 'onChange' } }} />,
      )

      await startEditing(user)
      await user.keyboard('Ad')
      expect(values(validate)).not.toContain('Ad')
      await user.keyboard('a{Enter}')
      expect(validate.mock.calls.at(-1)![0]).toBe('Ada')
      expect(values(validate).every((value) => value === NAME || value === 'Ada')).toBe(true)
      expect(field()).toHaveAttribute('data-invalid')
    })

    it('validationMode onBlur validates when focus leaves the Root, not when it moves to the SubmitTrigger', async () => {
      const validate = vi.fn(() => null)
      const { user } = await render(
        <Page
          rootProps={{ submitMode: 'enter' }}
          options={{ field: { validate, validationMode: 'onBlur' }, triggers: SAVE_AND_CANCEL }}
        />,
      )

      await startEditing(user)
      await user.tab()
      expect(trigger('submit')).toHaveFocus()
      expect(validate).not.toHaveBeenCalled()
      await user.click(button('After'))
      expect(validate).toHaveBeenCalledTimes(1)
      expect(values(validate)).toEqual([NAME])
    })

    it('sets data-filled, data-dirty, data-focused and data-touched on the Field and the Root', async () => {
      const { user } = await render(<Page initial="" />)

      ;[field(), root()].forEach((element) => {
        expect(element).not.toHaveAttribute('data-filled')
        expect(element).not.toHaveAttribute('data-dirty')
        expect(element).not.toHaveAttribute('data-touched')
        expect(element).not.toHaveAttribute('data-focused')
      })
      await startEditing(user)
      await user.keyboard('Ada')
      expect(field()).toHaveAttribute('data-focused')
      expect(root()).toHaveAttribute('data-focused')
      expect(field()).not.toHaveAttribute('data-filled')
      expect(field()).not.toHaveAttribute('data-dirty')
      await user.keyboard('{Enter}')
      ;[field(), root()].forEach((element) => {
        expect(element).toHaveAttribute('data-filled')
        expect(element).toHaveAttribute('data-dirty')
        expect(element).not.toHaveAttribute('data-touched')
      })
      await user.click(button('After'))
      ;[field(), root()].forEach((element) => {
        expect(element).toHaveAttribute('data-touched')
        expect(element).not.toHaveAttribute('data-focused')
      })
    })

    it('a press on the Field label focuses the Preview and starts nothing; while editing the label points at the Input', async () => {
      const onEditingChange = vi.fn()
      const { user } = await render(<Page rootProps={{ onEditingChange }} />)

      await user.click(label())
      expect(preview()).toHaveFocus()
      expect(queryInput()).toBe(null)
      expect(onEditingChange).not.toHaveBeenCalled()
      await user.keyboard('{Enter}')
      expect(label()).toHaveAttribute('for', input().id)
      await user.click(label())
      expect(input()).toHaveFocus()
    })

    it('focuses the control from a Field label inside a shadow root', async () => {
      const { shadow, container } = shadowContainer()
      const { user } = await render(<Page />, { container })
      await user.click(container.querySelector<HTMLElement>('[data-testid="label"]')!)
      expect(shadow.activeElement).toBe(container.querySelector('[data-testid="preview"]'))
    })

    it('a press on the Field label focuses the EditTrigger when there is one', async () => {
      const { user } = await render(<Page options={{ triggers: ['edit'] }} />)

      await user.click(label())
      expect(trigger('edit')).toHaveFocus()
      expect(queryInput()).toBe(null)
    })

    it('a form reset restores defaultValue and ends an edit without a commit, reason form-reset, silently', async () => {
      const onValueChange = vi.fn()
      const onEditingChange = vi.fn()
      const { user } = await render(
        <InForm uncontrolled rootProps={{ name: 'displayName', onValueChange, onEditingChange }} />,
      )

      await startEditing(user)
      await user.keyboard('Ada{Enter}')
      expect(entries()).toEqual([['displayName', 'Ada']])
      await startEditing(user)
      await user.keyboard('Grace')
      await act(async () => {
        ;(screen.getByTestId('form') as HTMLFormElement).reset()
      })
      await waitFor(() => {
        expect(preview().textContent).toBe(NAME)
      })
      expect(queryInput()).toBe(null)
      expect(entries()).toEqual([['displayName', NAME]])
      expect(values(onValueChange)).toEqual(['Ada', NAME])
      expect(details(onValueChange).reason).toBe('form-reset')
      expect(values(onEditingChange).at(-1)).toBe(false)
      expect(details(onEditingChange).reason).toBe('form-reset')
      await settle()
      expect(announced()).toBe('')
    })

    it('keeps the value when an ancestor calls preventDefault()', async () => {
      const onValueChange = vi.fn()
      const onEditingChange = vi.fn()
      const { user } = await render(
        <InForm uncontrolled rootProps={{ name: 'displayName', onValueChange, onEditingChange }} />,
      )

      await startEditing(user)
      await user.keyboard('Ada{Enter}')
      await startEditing(user)
      await user.keyboard('Grace')
      const edits = onEditingChange.mock.calls.length
      const reset = () => act(async () => (screen.getByTestId('form') as HTMLFormElement).reset())
      expect(await cancelledReset(reset)).toBe(1)
      expect((input() as HTMLInputElement).value).toBe('Grace')
      expect(entries()).toEqual([['displayName', 'Ada']])
      expect(values(onValueChange)).toEqual(['Ada'])
      expect(onEditingChange).toHaveBeenCalledTimes(edits)
    })

    it('disabled: a click and actionsRef.edit() start nothing', async () => {
      const onEditingChange = vi.fn()
      const { user } = await render(<WithActions rootProps={{ disabled: true, onEditingChange }} />)

      expect(root()).toHaveAttribute('data-disabled')
      expect(preview()).toHaveAttribute('data-disabled')
      await user.click(preview())
      expect(preview()).not.toHaveFocus()
      await user.click(button('Call edit'))
      expect(result()).toBe('false')
      expect(queryInput()).toBe(null)
      expect(onEditingChange).not.toHaveBeenCalled()
    })

    it('is disabled by a disabled Field', async () => {
      const { user } = await render(<Page options={{ field: { disabled: true } }} />)

      expect(preview()).toHaveAttribute('aria-disabled', 'true')
      expect(preview()).not.toHaveAttribute('tabindex')
      await user.click(preview())
      expect(queryInput()).toBe(null)
    })

    it('becoming disabled while editing cancels the edit, reason disabled', async () => {
      const onValueChange = vi.fn()
      const onEditingChange = vi.fn()
      const { user } = await render(<Disabler rootProps={{ onValueChange, onEditingChange }} />)

      await startEditing(user)
      await user.keyboard('Ada')
      await user.click(button('Disable'))
      expect(root()).toHaveAttribute('data-disabled')
      expect(queryInput()).toBe(null)
      expect(preview().textContent).toBe(NAME)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(values(onEditingChange)).toEqual([true, false])
      expect(details(onEditingChange).reason).toBe('disabled')
    })

    it('readOnly: a click and Enter start nothing, and the hidden input is submitted', async () => {
      const onEditingChange = vi.fn()
      const { user } = await render(
        <InForm rootProps={{ name: 'displayName', readOnly: true, onEditingChange }} />,
      )

      await user.click(preview())
      expect(queryInput()).toBe(null)
      await focus(preview())
      await user.keyboard('{Enter}')
      expect(queryInput()).toBe(null)
      expect(onEditingChange).not.toHaveBeenCalled()
      expect(entries()).toEqual([['displayName', NAME]])
    })

    it.each([
      { prop: 'disabled', attribute: 'data-disabled' },
      { prop: 'readOnly', attribute: 'data-readonly' },
      { prop: 'required', attribute: 'data-required' },
      { prop: 'autoResize', attribute: 'data-autoresize' },
    ])('sets $attribute on the Root and the Preview with $prop', async ({ prop, attribute }) => {
      const { setProps } = await render(<Profile rootProps={{}} />)

      expect(root()).not.toHaveAttribute(attribute)
      await setProps({ rootProps: { [prop]: true } })
      expect(root()).toHaveAttribute(attribute)
      expect(preview()).toHaveAttribute(attribute)
    })

    it.each([
      { prop: 'required', attribute: 'data-required' },
      { prop: 'autoResize', attribute: 'data-autoresize' },
    ])('sets $attribute on the Input with $prop', async ({ prop, attribute }) => {
      const { user } = await render(<Profile rootProps={{ [prop]: true }} />)

      await startEditing(user)
      expect(input()).toHaveAttribute(attribute)
    })

    it('sets data-disabled on the triggers while disabled', async () => {
      const { setProps } = await render(<Profile options={{ triggers: ['edit'] }} />)

      expect(trigger('edit')).not.toHaveAttribute('data-disabled')
      await setProps({ options: { triggers: ['edit'] }, rootProps: { disabled: true } })
      expect(trigger('edit')).toHaveAttribute('data-disabled')
    })
  })

  describe('composites', () => {
    it("in a Data Table cell, the Preview is the cell's target and Enter on it starts an edit", async () => {
      const { user } = await render(<NicknameTable />)

      await user.tab()
      expect(cell('ada', 'name')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(preview('ada')).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(input('ada')).toHaveFocus()
      expect(input('ada').value).toBe(NICKNAMES.ada)
    })

    it('in a Data Table cell, arrow keys in the Input move the caret and stay in the Input', async () => {
      const { user } = await render(<NicknameTable />)

      await user.click(preview('ada'))
      expect(input('ada')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(input('ada').selectionStart).toBe(0)
      await user.keyboard('{ArrowRight}')
      expect(input('ada').selectionStart).toBe(1)
      await user.keyboard('{ArrowDown}{ArrowUp}{Home}')
      expect(input('ada')).toHaveFocus()
      expect(input('ada').selectionStart).toBe(0)
    })

    it('in a Data Table cell, Escape cancels the edit and the table does not take it', async () => {
      const { user } = await render(<NicknameTable />)

      await user.click(preview('ada'))
      await user.keyboard('Ada{Escape}')
      expect(preview('ada')).toHaveFocus()
      expect(preview('ada').textContent).toBe(NICKNAMES.ada)
      expect(cell('ada', 'nickname')).not.toHaveFocus()
    })

    it('in a Data Table cell, Enter commits and focus returns to the Preview', async () => {
      const { user } = await render(<NicknameTable />)

      await user.click(preview('ada'))
      await user.keyboard('Ace{Enter}')
      expect(preview('ada')).toHaveFocus()
      expect(preview('ada').textContent).toBe('Ace')
    })
  })

  describe('prop: autoResize', () => {
    it.skipIf(isJSDOM)(
      'sizes the Input with field-sizing: content when the browser supports it',
      async () => {
        const { user, setProps } = await render(<Profile rootProps={{}} />)

        await startEditing(user)
        expect(getComputedStyle(input()).getPropertyValue('field-sizing')).not.toBe('content')
        await user.keyboard('{Escape}')
        await setProps({ rootProps: { autoResize: true } })
        await startEditing(user)
        expect(getComputedStyle(input()).getPropertyValue('field-sizing')).toBe('content')
      },
    )

    it.skipIf(isJSDOM)(
      'measures the width of an input as the text grows when field-sizing is not supported',
      async () => {
        stubFieldSizingUnsupported()
        const { user } = await render(
          <Profile rootProps={{ autoResize: true, selectOnFocus: false }} />,
        )

        await startEditing(user)
        expect(getComputedStyle(input()).getPropertyValue('field-sizing')).not.toBe('content')
        const before = input().getBoundingClientRect().width
        await user.keyboard(' with a much longer suffix than before')
        await waitFor(() => {
          expect(input().getBoundingClientRect().width).toBeGreaterThan(before + 50)
        })
      },
    )

    it.skipIf(isJSDOM)(
      'measures the height of a textarea as lines are added when field-sizing is not supported',
      async () => {
        stubFieldSizingUnsupported()
        const { user } = await render(
          <Profile
            rootProps={{ autoResize: true, selectOnFocus: false }}
            options={{ textarea: true, inputProps: { rows: 1 } }}
          />,
        )

        await startEditing(user)
        const before = input().getBoundingClientRect().height
        await user.keyboard('{Enter}two{Enter}three{Enter}four')
        await waitFor(() => {
          expect(input().getBoundingClientRect().height).toBeGreaterThan(before * 2)
        })
      },
    )

    it.skipIf(isJSDOM)(
      'without autoResize the width of the Input does not follow its text',
      async () => {
        const { user } = await render(<Profile rootProps={{ selectOnFocus: false }} />)

        await startEditing(user)
        const before = input().getBoundingClientRect().width
        await user.keyboard(' with a much longer suffix than before')
        await settle()
        expect(input().getBoundingClientRect().width).toBe(before)
      },
    )
  })

  describe('server rendering', () => {
    it('renders the Preview with its role, tabindex and text, and the hidden input; the Field label names it after hydration', async () => {
      const { container, hydrate } = await renderToString(
        <Page rootProps={{ name: 'displayName' }} />,
      )

      const span = () => container.querySelector('[data-testid="preview"]') as HTMLElement
      expect(span()).toHaveAttribute('role', 'button')
      expect(span()).toHaveAttribute('tabindex', '0')
      expect(span().textContent).toBe(NAME)
      const hidden = container.querySelector(
        'input[type="hidden"][name="displayName"]',
      ) as HTMLInputElement
      expect(hidden.value).toBe(NAME)
      expect(container.querySelector('[data-testid="input"]')).toBe(null)
      await hydrate()
      const labelId = container.querySelector('[data-testid="label"]')!.id
      expect(span().getAttribute('aria-labelledby')).toBe(`${labelId} ${span().id}`)
    })

    it('defaultEditing renders the Input in the markup and moves no focus after hydration', async () => {
      const { container, hydrate } = await renderToString(
        <Page rootProps={{ defaultEditing: true }} />,
      )

      const markupInput = () => container.querySelector('[data-testid="input"]') as HTMLInputElement
      expect(markupInput()).not.toBe(null)
      expect(container.querySelector('[data-testid="preview"]')).toBe(null)
      await hydrate()
      await settle()
      expect(markupInput().value).toBe(NAME)
      expect(markupInput()).not.toHaveFocus()
      expect(document.activeElement).toBe(document.body)
    })

    it('defaultEditing renders the Input and moves no focus on mount', async () => {
      await render(<Page rootProps={{ defaultEditing: true }} />)

      await settle()
      expect(input().value).toBe(NAME)
      expect(input()).not.toHaveFocus()
      expect(document.activeElement).toBe(document.body)
    })
  })

  describe('reasons and details', () => {
    it.each([
      { reason: 'keyboard', commits: true, run: async (user: any) => user.keyboard('{Enter}') },
      { reason: 'escape-key', commits: false, run: async (user: any) => user.keyboard('{Escape}') },
      {
        reason: 'input-blur',
        commits: true,
        run: async (user: any) => user.click(button('After')),
      },
      {
        reason: 'submit-press',
        commits: true,
        run: async (user: any) => user.click(trigger('submit')),
      },
      {
        reason: 'cancel-press',
        commits: false,
        run: async (user: any) => user.click(trigger('cancel')),
      },
    ])('ends an edit with reason $reason', async ({ reason, commits, run }) => {
      const onEditingChange = vi.fn()
      const onValueChange = vi.fn()
      const { user } = await render(
        <Page
          rootProps={{ onEditingChange, onValueChange }}
          options={{ triggers: SAVE_AND_CANCEL }}
        />,
      )

      await startEditing(user)
      await user.keyboard('Ada')
      await run(user)
      expect(values(onEditingChange)).toEqual([true, false])
      expect(details(onEditingChange).reason).toBe(reason)
      expect(onValueChange.mock.calls.map((call) => [call[0], call[1].reason])).toEqual(
        commits ? [['Ada', reason]] : [],
      )
    })

    it('reports none at the start of an edit and input-change while typing', async () => {
      const onInputValueChange = vi.fn()
      const { user } = await render(<Page rootProps={{ onInputValueChange }} />)

      await startEditing(user)
      expect(values(onInputValueChange)).toEqual([NAME])
      expect(details(onInputValueChange).reason).toBe('none')
      await user.keyboard('A')
      expect(values(onInputValueChange)).toEqual([NAME, 'A'])
      expect(details(onInputValueChange).reason).toBe('input-change')
    })

    it('calls onValueChange with the new value and an event', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Page rootProps={{ onValueChange }} />)

      await startEditing(user)
      await user.keyboard('Ada{Enter}')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(details(onValueChange).event).toBeInstanceOf(KeyboardEvent)
      expect(details(onValueChange).isCanceled).toBe(false)
    })
  })

  describe('development warnings', () => {
    it('does not warn for a labelled Editable', async () => {
      await expect(async () => {
        await render(
          <Page rootProps={{ defaultEditing: true }} options={{ triggers: ALL_TRIGGERS }} />,
        )
        await wait(20)
      }).not.toWarnDev()
    })

    it('warns when the Input has no accessible name', async () => {
      await expect(async () => {
        await render(
          <Page
            rootProps={{ defaultEditing: true }}
            options={{ field: false, inputProps: { 'aria-label': undefined } }}
          />,
        )
        await wait(20)
      }).toWarnDev('Input')
    })

    it('warns for activationMode="none" without an EditTrigger and with editing uncontrolled', async () => {
      await expect(async () => {
        await render(<Page rootProps={{ activationMode: 'none' }} />)
        await wait(20)
      }).toWarnDev('activationMode')
    })

    it('does not warn for activationMode="none" with an EditTrigger', async () => {
      await expect(async () => {
        await render(
          <Page rootProps={{ activationMode: 'none' }} options={{ triggers: ['edit'] }} />,
        )
        await wait(20)
      }).not.toWarnDev()
    })

    it.each([
      { prop: 'value', props: { value: 'Ada' } },
      { prop: 'defaultValue', props: { defaultValue: 'Ada' } },
      { prop: 'name', props: { name: 'displayName' } },
    ])('warns when the Input is given $prop', async ({ prop, props }) => {
      await expect(async () => {
        await render(<Page rootProps={{ defaultEditing: true }} options={{ inputProps: props }} />)
        await wait(20)
      }).toWarnDev(prop)
    })

    it('warns for a trigger outside a Root', async () => {
      await expect(async () => {
        await render(<Editable.SubmitTrigger>Save</Editable.SubmitTrigger>)
        await wait(20)
      }).toWarnDev('Root')
    })
  })
})
