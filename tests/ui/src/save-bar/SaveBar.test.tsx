import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createRenderer } from '#test-utils'
import { screen } from '@mui/internal-test-utils'
import { Dialog } from '@base-ui/react/dialog'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import {
  Bar,
  CONTROLS,
  Page,
  SaveBar,
  bar,
  byTestId,
  click,
  deferred,
  discardButton,
  focus,
  input,
  isShown,
  leave,
  pressSave,
  run,
  saveButton,
  settle,
  status,
  type,
} from './fixtures'
import { LINES, Repeater, RepeaterFixture } from '../repeater/fixtures'
import type { ControlCase } from './fixtures'

const reasons = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map(([value, details]) => [value, details.reason])

const actions = () => React.createRef<any>() as React.MutableRefObject<any>

/** The status writes its first text after a pause in input. */
const afterPause = () => settle(300)

describe('<SaveBar />', () => {
  const { render, renderToString } = createRenderer()

  describe('parts', () => {
    it('renders a hidden, inert region and an empty status beside it', async () => {
      await render(<Page />)
      await settle()

      expect(bar()).toHaveAttribute('role', 'region')
      expect(bar()).toHaveAttribute('aria-label', 'Unsaved changes')
      expect(bar()).toHaveAttribute('data-side', 'bottom')
      expect(bar()).toHaveAttribute('data-slot', 'save-bar-bar')
      expect(bar()).toHaveAttribute('inert')
      expect(bar()).toHaveAttribute('data-hidden')
      expect(status()).toHaveAttribute('role', 'status')
      expect(status()).toHaveAttribute('aria-live', 'polite')
      expect(status()).toHaveAttribute('aria-atomic', 'true')
      expect(status().textContent).toBe('')
      expect(bar().contains(status())).toBe(false)
      for (const button of [saveButton(), discardButton()]) {
        expect(button.tagName).toBe('BUTTON')
        expect(button).toHaveAttribute('type', 'button')
      }
    })

    it('renders another element through render and hands className its state', async () => {
      await render(
        <SaveBar.Root dirty>
          <SaveBar.Status />
          <SaveBar.Bar
            data-testid="bar"
            render={<footer />}
            className={(state: { dirty: boolean; hidden: boolean }) =>
              `dirty-${state.dirty} hidden-${state.hidden}`
            }
          />
        </SaveBar.Root>,
      )
      await settle()

      expect(bar().tagName).toBe('FOOTER')
      expect(bar()).toHaveClass('dirty-true', 'hidden-false')
    })
  })

  describe('dirty', () => {
    it('shows the bar for a change and hides it when the value is typed back', async () => {
      const onDirtyChange = vi.fn()
      await render(<Page root={{ onDirtyChange }} />)
      await settle()
      expect(isShown()).toBe(false)

      await type('name', 'Grace')
      expect(isShown()).toBe(true)
      for (const element of [bar(), saveButton(), discardButton()]) {
        expect(element).toHaveAttribute('data-dirty')
      }

      await type('name', 'Ada')
      expect(isShown()).toBe(false)
      expect(bar()).not.toHaveAttribute('data-dirty')
      expect(reasons(onDirtyChange)).toEqual([
        [true, 'input-change'],
        [false, 'input-change'],
      ])
    })

    it('stays shown until every form is clean', async () => {
      await render(<Page />)
      await settle()

      await type('name', 'Grace')
      await type('city', 'Paris')
      await type('name', 'Ada')
      expect(isShown()).toBe(true)

      await type('city', 'London')
      expect(isShown()).toBe(false)
    })

    it('ignores a form it was not given', async () => {
      await render(<Page root={{ forms: ['billing'] }} />)
      await settle()

      await type('name', 'Grace')
      expect(isShown()).toBe(false)

      await type('city', 'Paris')
      expect(isShown()).toBe(true)
    })

    it('takes the dirty prop beside the forms', async () => {
      const { setProps } = await render(<Page />)
      await settle()

      await setProps({ root: { dirty: true } })
      await settle()
      expect(isShown()).toBe(true)

      await type('name', 'Grace')
      await setProps({ root: { dirty: false } })
      await settle()
      expect(isShown()).toBe(true)

      await type('name', 'Ada')
      expect(isShown()).toBe(false)
    })

    it('sees a value a script wrote with check, and makes it the baseline with commit', async () => {
      const actionsRef = actions()
      await render(<Page root={{ actionsRef }} />)
      await settle()

      input('name').value = 'Script'
      expect(isShown()).toBe(false)
      expect(actionsRef.current.isDirty()).toBe(true)

      await run(() => actionsRef.current.check())
      expect(isShown()).toBe(true)

      await run(() => actionsRef.current.commit('profile'))
      expect(isShown()).toBe(false)
      await type('name', 'Ada')
      expect(isShown()).toBe(true)
    })
  })

  describe('form controls', () => {
    it.each(CONTROLS)(
      'follows, discards and saves a $name',
      async ({ control, change, initial, changed }: ControlCase) => {
        const saveAction = vi.fn()
        const { user } = await render(
          <div>
            <Form id="profile" data-testid="profile">
              <Field.Root name="value">{control()}</Field.Root>
            </Form>
            <Bar forms={['profile']} saveAction={saveAction} />
          </div>,
        )
        await settle()
        const value = () => new FormData(byTestId<HTMLFormElement>('profile')).get('value')
        const apply = async () => {
          await change(user)
          await settle()
        }
        expect(value()).toBe(initial)
        expect(isShown()).toBe(false)

        await apply()
        expect(value()).toBe(changed)
        expect(isShown()).toBe(true)

        await click(discardButton())
        expect(value()).toBe(initial)
        expect(isShown()).toBe(false)

        await apply()
        await click(saveButton())
        expect(saveAction).toHaveBeenCalledTimes(1)
        expect(isShown()).toBe(false)

        await run(() => byTestId<HTMLFormElement>('profile').reset())
        expect(value()).toBe(changed)
        expect(isShown()).toBe(false)
      },
    )
  })

  describe('prop: saveAction', () => {
    it('keeps pending save errors with the submitted rows after a move', async () => {
      const action = deferred<{ errors: Record<string, string> }>()
      const saveAction = vi.fn(() => action.promise)
      await render(
        <div>
          <Form id="profile">
            {customElements.get('hamur-repeater') ? (
              <Repeater.Root name="lines" defaultValue={LINES}>
                <Repeater.List>
                  <template
                    dangerouslySetInnerHTML={{
                      __html: `<hamur-repeater-item>
                        <hamur-field data-field="price">
                          <hamur-input><input required /></hamur-input>
                          <hamur-field-error></hamur-field-error>
                        </hamur-field>
                        <hamur-repeater-move-button to="previous">
                          <button type="button">Up</button>
                        </hamur-repeater-move-button>
                      </hamur-repeater-item>`,
                    }}
                  />
                </Repeater.List>
              </Repeater.Root>
            ) : (
              <RepeaterFixture />
            )}
          </Form>
          <Bar forms={['profile']} saveAction={saveAction} />
        </div>,
      )
      await settle()
      for (const row of document.querySelectorAll('hamur-repeater-item')) {
        const { id } = (row as HTMLElement & { value: { id: string } }).value
        row.querySelector('input')!.dataset.testid = `price-${id}`
        row.querySelector('button')!.dataset.testid = `previous-${id}`
      }
      await type('price-a', '1')
      await type('price-b', '2')
      await type('price-c', '3')
      await click(saveButton())
      expect(saveAction).toHaveBeenCalledTimes(1)
      await click(byTestId('previous-b'))
      expect(input('price-b').name).toBe('lines.0.price')
      await run(() => action.resolve({ errors: { 'lines.1.price': 'Too high' } }))
      expect(input('price-b')).toHaveAttribute('aria-invalid', 'true')
      expect(input('price-a')).not.toHaveAttribute('aria-invalid', 'true')
    })

    it('validates untouched forms included in a combined save', async () => {
      const saveAction = vi.fn()
      await render(
        <div>
          <form id="profile">
            <input name="name" data-testid="name" />
          </form>
          <form id="billing">
            <input name="city" data-testid="city" required />
          </form>
          <Bar forms={['profile', 'billing']} saveAction={saveAction} />
        </div>,
      )
      await settle()
      await type('name', 'Grace')
      await click(saveButton())
      expect(saveAction).not.toHaveBeenCalled()
      expect(bar()).toHaveAttribute('data-failed')
    })

    it('is called once with the values of every form, and is pending until it settles', async () => {
      const action = deferred()
      const saveAction = vi.fn(
        (_: object, __: { reason: string; signal: AbortSignal }) => action.promise,
      )
      await render(<Page root={{ saveAction }} />)
      await settle()
      await type('name', 'Grace')

      await focus(saveButton())
      await click(saveButton())
      await click(saveButton())

      expect(saveAction).toHaveBeenCalledTimes(1)
      expect(saveAction.mock.calls[0][0]).toEqual({ name: 'Grace', nick: 'Al', city: 'London' })
      expect(saveAction.mock.calls[0][1].reason).toBe('submit-press')
      expect(bar()).toHaveAttribute('data-pending')
      for (const button of [saveButton(), discardButton()]) {
        expect(button).toHaveAttribute('aria-disabled', 'true')
        expect(button).not.toHaveAttribute('disabled')
        expect(button).toHaveAttribute('data-pending')
      }
      expect(document.activeElement).toBe(saveButton())

      await run(() => action.resolve())
      expect(isShown()).toBe(false)
      await type('name', 'Ada')
      expect(isShown()).toBe(true)
    })

    it('leaves a value changed while it ran unsaved', async () => {
      const action = deferred()
      await render(<Page root={{ saveAction: () => action.promise }} />)
      await settle()
      await type('name', 'Grace')
      await click(saveButton())
      await type('nick', 'Bo')

      await run(() => action.resolve())
      expect(isShown()).toBe(true)
      expect(input('nick').value).toBe('Bo')

      await type('nick', 'Al')
      expect(isShown()).toBe(false)
    })

    it('keeps the changes after a rejection, until the next change', async () => {
      const error = new Error('offline')
      const onActionError = vi.fn()
      await render(<Page root={{ saveAction: () => Promise.reject(error), onActionError }} />)
      await settle()
      await type('name', 'Grace')

      await click(saveButton())

      expect(onActionError).toHaveBeenCalledTimes(1)
      expect(onActionError.mock.calls[0][0]).toBe(error)
      expect(isShown()).toBe(true)
      expect(bar()).toHaveAttribute('data-failed')
      expect(saveButton()).toHaveAttribute('data-failed')

      await type('name', 'Joan')
      expect(bar()).not.toHaveAttribute('data-failed')
    })

    it('puts returned errors on their fields and focuses the first once', async () => {
      const saveAction = async () => ({ errors: { city: 'Unknown city', name: 'Name taken' } })
      await render(<Page root={{ saveAction }} />)
      await settle()
      await type('city', 'Atlantis')
      await type('name', 'Grace')
      await focus(saveButton())
      const focused = vi.fn()
      input('name').addEventListener('focus', focused)
      const other = vi.fn()
      input('city').addEventListener('focus', other)

      await click(saveButton())
      await settle(40)

      expect(byTestId('name-error').textContent).toBe('Name taken')
      expect(byTestId('city-error').textContent).toBe('Unknown city')
      expect(document.activeElement).toBe(input('name'))
      expect(focused).toHaveBeenCalledTimes(1)
      expect(other).not.toHaveBeenCalled()
      expect(bar()).toHaveAttribute('data-failed')
      expect(isShown()).toBe(true)
    })

    it('saves on Enter in a form instead of leaving the page', async () => {
      const saveAction = vi.fn()
      await render(<Page root={{ saveAction }} />)
      await settle()
      await type('name', 'Grace')

      await run(() => byTestId<HTMLFormElement>('profile').requestSubmit())

      expect(saveAction).toHaveBeenCalledTimes(1)
      expect(isShown()).toBe(false)
    })
  })

  describe('the submits of the forms', () => {
    it('submits only the forms with changes', async () => {
      const profile = vi.fn()
      const billing = vi.fn()
      await render(<Page profile={{ submitAction: profile }} billing={{ submitAction: billing }} />)
      await settle()
      await type('city', 'Paris')

      await click(saveButton())

      expect(billing).toHaveBeenCalledTimes(1)
      expect(profile).not.toHaveBeenCalled()
      expect(isShown()).toBe(false)
    })

    it('keeps the form that failed and takes the other as saved', async () => {
      const onActionError = vi.fn()
      await render(
        <Page
          profile={{ submitAction: () => Promise.resolve() }}
          billing={{ submitAction: () => Promise.reject(new Error('offline')), onActionError }}
        />,
      )
      await settle()
      await type('name', 'Grace')
      await type('city', 'Paris')

      await click(saveButton())

      expect(onActionError).toHaveBeenCalledTimes(1)
      expect(isShown()).toBe(true)
      expect(bar()).toHaveAttribute('data-failed')

      await click(discardButton())
      expect(input('name').value).toBe('Grace')
      expect(input('city').value).toBe('London')
      expect(isShown()).toBe(false)
    })

    it('follows a Form the user submits', async () => {
      const action = deferred()
      await render(<Page profile={{ submitAction: () => action.promise }} />)
      await settle()
      await type('name', 'Grace')

      await run(() => byTestId<HTMLFormElement>('profile').requestSubmit())
      expect(bar()).toHaveAttribute('data-pending')

      await run(() => action.resolve())
      expect(isShown()).toBe(false)
    })
  })

  describe('validation', () => {
    it('sends nothing while a form is invalid and focuses its field', async () => {
      const saveAction = vi.fn()
      await render(<Page root={{ saveAction }} />)
      await settle()
      await type('name', 'Grace')
      await type('city', '')
      await focus(saveButton())

      await click(saveButton())

      expect(saveAction).not.toHaveBeenCalled()
      expect(document.activeElement).toBe(input('city'))
      expect(bar()).toHaveAttribute('data-failed')
      expect(bar()).not.toHaveAttribute('data-pending')

      await type('city', 'Paris')
      await click(saveButton())
      expect(saveAction).toHaveBeenCalledTimes(1)
    })
  })

  describe('discard', () => {
    it('resets the forms with changes, then tells the app', async () => {
      const onDiscard = vi.fn()
      const onDirtyChange = vi.fn()
      await render(<Page root={{ onDiscard, onDirtyChange }} />)
      await settle()
      await type('name', 'Grace')
      await type('city', 'Paris')

      await click(discardButton())

      expect(input('name').value).toBe('Ada')
      expect(input('city').value).toBe('London')
      expect(isShown()).toBe(false)
      expect(onDiscard).toHaveBeenCalledTimes(1)
      expect(onDiscard.mock.calls[0][0].reason).toBe('cancel-press')
      expect(onDirtyChange.mock.lastCall![1].reason).toBe('cancel-press')
    })

    it('puts back the saved values after a save', async () => {
      await render(<Page root={{ saveAction: () => {} }} />)
      await settle()
      await type('name', 'Grace')
      await click(saveButton())
      await type('name', 'Joan')

      await click(discardButton())

      expect(input('name').value).toBe('Grace')
      expect(isShown()).toBe(false)
    })
  })

  describe('prop: guard', () => {
    it('cancels beforeunload only while there are unsaved changes', async () => {
      await render(<Page />)
      await settle()
      expect(leave()).toBe(false)

      await type('name', 'Grace')
      expect(leave()).toBe(true)

      await type('name', 'Ada')
      expect(leave()).toBe(false)
    })

    it('leaves the page alone with false', async () => {
      const { setProps } = await render(<Page root={{ guard: false }} />)
      await settle()
      await type('name', 'Grace')
      expect(leave()).toBe(false)

      await setProps({ root: { guard: true } })
      await settle()
      expect(leave()).toBe(true)
    })

    it('removes its listener on unmount', async () => {
      const { unmount } = await render(<Page />)
      await settle()
      await type('name', 'Grace')
      expect(leave()).toBe(true)

      await run(() => unmount())
      expect(leave()).toBe(false)
    })
  })

  describe('prop: hotkey', () => {
    it('saves with Mod+S from a text field, and only once while the key repeats', async () => {
      const action = deferred()
      const saveAction = vi.fn(() => action.promise)
      await render(<Page root={{ saveAction }} />)
      await settle()
      await type('name', 'Grace')
      expect(saveButton()).toHaveAttribute('aria-keyshortcuts')

      expect(await pressSave(input('name'), { repeat: true })).toBe(true)
      expect(saveAction).not.toHaveBeenCalled()
      expect(await pressSave(input('name'))).toBe(true)
      expect(saveAction).toHaveBeenCalledTimes(1)
    })

    it('takes the key with nothing to save', async () => {
      const saveAction = vi.fn()
      await render(<Page root={{ saveAction }} />)
      await settle()
      expect(saveButton()).not.toHaveAttribute('aria-keyshortcuts')

      expect(await pressSave(input('name'))).toBe(true)
      expect(saveAction).not.toHaveBeenCalled()
    })

    it('does not save from a modal dialog', async () => {
      const saveAction = vi.fn()
      await render(
        <div>
          <Page root={{ saveAction, dirty: true }} />
          <Dialog.Root open>
            <Dialog.Portal>
              <Dialog.Popup>
                <input data-testid="modal-input" aria-label="Search" />
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>,
      )
      await settle()

      await pressSave(input('modal-input'))

      expect(saveAction).not.toHaveBeenCalled()
    })

    it('leaves the key alone with false', async () => {
      const saveAction = vi.fn()
      await render(<Page root={{ saveAction, hotkey: false }} />)
      await settle()
      await type('name', 'Grace')

      expect(await pressSave(input('name'))).toBe(false)
      expect(saveAction).not.toHaveBeenCalled()
    })
  })

  describe('focus', () => {
    it.each([
      { name: 'Save', button: saveButton, value: 'Bo' },
      { name: 'Discard', button: discardButton, value: 'Al' },
    ])(
      'returns to the last field after $name hides the bar',
      async ({ button, value }: { button: () => HTMLElement; value: string }) => {
        await render(<Page root={{ saveAction: () => {} }} />)
        await settle()
        await type('nick', 'Bo')
        await focus(button())
        expect(document.activeElement).toBe(button())

        await click(button())

        expect(input('nick').value).toBe(value)
        expect(document.activeElement).toBe(input('nick'))
      },
    )

    it('does not move when the bar appears', async () => {
      await render(<Page />)
      await settle()
      await type('nick', 'Bo')

      expect(isShown()).toBe(true)
      expect(document.activeElement).toBe(input('nick'))
    })

    it('stays where it is when it is outside the bar', async () => {
      const actionsRef = actions()
      await render(<Page root={{ actionsRef }} />)
      await settle()
      await type('name', 'Grace')
      await focus(input('city'))

      await run(() => actionsRef.current.commit())

      expect(isShown()).toBe(false)
      expect(document.activeElement).toBe(input('city'))
    })
  })

  describe('status', () => {
    it('says unsaved changes once, after a pause in input', async () => {
      await render(<Page />)
      await settle()

      await type('name', 'G')
      expect(status().textContent).toBe('')
      await afterPause()
      expect(status().textContent).toBe('You have unsaved changes')
    })

    it('says nothing of a change that was taken back', async () => {
      await render(<Page />)
      await settle()

      await type('name', 'G')
      await type('name', 'Ada')
      await afterPause()

      expect(status().textContent).toBe('')
    })

    it.each([
      { name: 'saved', action: () => Promise.resolve(), text: 'Changes saved' },
      {
        name: 'failed',
        action: () => Promise.reject(new Error('offline')),
        text: 'Changes could not be saved',
      },
    ])(
      'says that a save $name',
      async ({ action, text }: { action: () => Promise<void>; text: string }) => {
        await render(<Page root={{ saveAction: action, onActionError: () => {} }} />)
        await settle()
        await type('name', 'Grace')

        await click(saveButton())

        expect(status().textContent).toBe(text)
      },
    )

    it('says that it saves, with the labels of the app', async () => {
      await render(
        <Page
          root={{
            saveAction: () => new Promise(() => {}),
            labels: { bar: 'Profil', saving: 'Kaydediliyor' },
          }}
        />,
      )
      await settle()
      expect(bar()).toHaveAttribute('aria-label', 'Profil')
      await type('name', 'Grace')

      await click(saveButton())

      expect(status().textContent).toBe('Kaydediliyor')
    })
  })

  describe('server rendering and hydration', () => {
    it('renders the bar hidden and inert and the status empty, also while dirty', async () => {
      const { container } = await renderToString(<Page root={{ dirty: true }} />)

      const rendered = container.querySelector('[data-testid="bar"]')!
      expect(rendered).toHaveAttribute('inert')
      expect(rendered).toHaveAttribute('data-hidden')
      expect(container.querySelector('[data-testid="status"]')!.textContent).toBe('')
    })

    it('hydrates without a mismatch, then counts what was typed before', async () => {
      const error = vi.spyOn(console, 'error')
      const { hydrate } = await renderToString(<Page />)
      screen.getByTestId<HTMLInputElement>('name').value = 'Typed'

      await run(() => hydrate())

      expect(error).not.toHaveBeenCalled()
      expect(isShown()).toBe(true)
      await type('name', 'Ada')
      expect(isShown()).toBe(false)
      // A browser blurs a focused field when its page is removed, and the Field then validates.
      await run(() => input('name').blur())
      error.mockRestore()
    })
  })
})
