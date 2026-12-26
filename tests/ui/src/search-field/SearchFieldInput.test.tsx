import { composingKey } from '../neutral/composingKey'
import { describe, expect, it, vi } from 'vitest'
import { createInstance } from '../../../../packages/ui-core/src/primitive/index'
import { searchFieldPrimitive } from '../../../../packages/ui-dom/src/search-field'
import { createTestHost } from '../../../../packages/ui-core/test/primitive/host'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { SearchField } from '@base-ui/react/search-field'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent, flushMicrotasks, screen, waitFor } from '@mui/internal-test-utils'
import {
  InPopup,
  Search,
  clear,
  compose,
  dispatchKeyDown,
  endCompositionThenKey,
  entries,
  focus,
  input,
  keyDown,
  queryClear,
  reasons,
  root,
  settle,
} from './fixtures'

const cancelOnEscape = (_value: string, details: any) => {
  if (details.reason === 'escape-key') {
    details.cancel()
  }
}

const submitted = () => vi.fn((event: Event) => event.preventDefault())

/**
 * SearchField.Input: the attributes it writes (`type`, `role`, `inputmode`, `enterkeyhint` and the
 * text assistance defaults), Escape (clear, `preventDefault()`, propagation, `cancel()`,
 * `allowPropagation()`, inside a Dialog and a Popover), Enter (`onSearch` and the implicit
 * submission), the IME composition, and the Field and Form composition. Decisions 3 to 5, 8, 11,
 * 12, 14, 16, 33 and 37 and the Escape and Enter, IME, Field and Form composition and Neutral test
 * suite sections (groups 1, 6 to 10, Chromium 3 and 4) of `docs/design/log/search-field.md`.
 */
describe('<SearchField.Input />', () => {
  const { render } = createRenderer()

  it('discards an unfinished composition when the root is replaced', async () => {
    const instance = createInstance(searchFieldPrimitive, {
      host: createTestHost().host(),
      options: { value: 'old' },
    })
    const field = document.createElement('input')
    const detach = instance.api.attachRoot()
    const unbind = instance.api.attachInput(field)
    await fireEvent.compositionStart(field, { data: '' })
    instance.api.controller.handleInputChange('draft')
    expect(instance.state.composingValue).toBe('draft')
    unbind()
    detach()
    instance.update({ value: 'new' })
    const release = instance.api.attachRoot()
    const remove = instance.api.attachInput(document.createElement('input'))
    expect(instance.state.composingValue ?? instance.state.value).toBe('new')
    remove()
    release()
    instance.destroy()
  })

  describe('attributes', () => {
    it('renders type text with role searchbox by default', async () => {
      await render(<Search />)
      expect(input().tagName).toBe('INPUT')
      expect(input()).toHaveAttribute('type', 'text')
      expect(input()).toHaveAttribute('role', 'searchbox')
      expect(screen.getByRole('searchbox')).toBe(input())
    })

    it('renders type search with no role when the app gives type search', async () => {
      await render(<Search inputProps={{ type: 'search' }} />)
      expect(input()).toHaveAttribute('type', 'search')
      expect(input()).not.toHaveAttribute('role')
      expect(screen.getByRole('searchbox')).toBe(input())
    })

    it.each([
      { name: 'inputmode', attribute: 'inputmode', value: 'search' },
      { name: 'enterkeyhint', attribute: 'enterkeyhint', value: 'search' },
      { name: 'autocomplete', attribute: 'autocomplete', value: 'off' },
      { name: 'autocapitalize', attribute: 'autocapitalize', value: 'off' },
      { name: 'autocorrect', attribute: 'autocorrect', value: 'off' },
      { name: 'spellcheck', attribute: 'spellcheck', value: 'false' },
    ])('writes $name="$value" by default', async ({ attribute, value }) => {
      await render(<Search />)
      expect(input()).toHaveAttribute(attribute, value)
    })

    it.each([
      {
        name: 'inputmode',
        prop: 'inputMode',
        given: 'text',
        attribute: 'inputmode',
        value: 'text',
      },
      {
        name: 'enterkeyhint',
        prop: 'enterKeyHint',
        given: 'done',
        attribute: 'enterkeyhint',
        value: 'done',
      },
      {
        name: 'autocomplete',
        prop: 'autoComplete',
        given: 'on',
        attribute: 'autocomplete',
        value: 'on',
      },
      {
        name: 'autocapitalize',
        prop: 'autoCapitalize',
        given: 'sentences',
        attribute: 'autocapitalize',
        value: 'sentences',
      },
      {
        name: 'autocorrect',
        prop: 'autoCorrect',
        given: 'on',
        attribute: 'autocorrect',
        value: 'on',
      },
      {
        name: 'spellcheck',
        prop: 'spellCheck',
        given: true,
        attribute: 'spellcheck',
        value: 'true',
      },
    ])('writes the app’s $name', async ({ prop, given, attribute, value }) => {
      await render(<Search inputProps={{ [prop]: given }} />)
      expect(input()).toHaveAttribute(attribute, value)
    })

    it('writes no aria-label and none of the popup or live attributes', async () => {
      await render(<Search rootProps={{ defaultValue: 'cats', loading: true }} />)
      for (const attribute of [
        'aria-label',
        'aria-autocomplete',
        'aria-haspopup',
        'aria-expanded',
        'aria-activedescendant',
        'aria-busy',
        'aria-live',
      ]) {
        expect(input()).not.toHaveAttribute(attribute)
      }
    })

    it('passes the other input attributes through', async () => {
      await render(
        <Search
          inputProps={{
            name: 'q',
            id: 'site-search',
            placeholder: 'Search',
            maxLength: 50,
            pattern: '[a-z]*',
            required: true,
            dirName: 'q.dir',
          }}
        />,
      )
      expect(input()).toHaveAttribute('name', 'q')
      expect(input().id).toBe('site-search')
      expect(input()).toHaveAttribute('placeholder', 'Search')
      expect(input()).toHaveAttribute('maxlength', '50')
      expect(input()).toHaveAttribute('pattern', '[a-z]*')
      expect(input()).toHaveAttribute('dirname', 'q.dir')
      expect(input()).toBeRequired()
    })
  })

  describe('Escape', () => {
    it('clears a filled field with escape-key, prevents the default and stops propagation', async () => {
      const onValueChange = vi.fn()
      const ancestor = vi.fn()
      await render(
        <Search
          rootProps={{ defaultValue: 'cats', onValueChange }}
          wrapperProps={{ onKeyDown: ancestor }}
        />,
      )
      await focus(input())
      expect(await keyDown('Escape')).toBe(false)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      const [value, details] = onValueChange.mock.calls[0]
      expect(value).toBe('')
      expect(details.reason).toBe('escape-key')
      expect(details.event.type).toBe('keydown')
      expect(details.trigger).toBe(undefined)
      expect(input().value).toBe('')
      expect(ancestor).not.toHaveBeenCalled()
    })

    it('does not handle Escape on an empty field, which reaches the ancestor', async () => {
      const onValueChange = vi.fn()
      const ancestor = vi.fn()
      await render(<Search rootProps={{ onValueChange }} wrapperProps={{ onKeyDown: ancestor }} />)
      await focus(input())
      expect(input().value).toBe('')
      expect(await keyDown('Escape')).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(ancestor).toHaveBeenCalledTimes(1)
    })

    it('keeps the value, prevents the default and propagates when the clear is canceled', async () => {
      const onValueChange = vi.fn(cancelOnEscape)
      const ancestor = vi.fn()
      await render(
        <Search
          rootProps={{ defaultValue: 'cats', onValueChange }}
          wrapperProps={{ onKeyDown: ancestor }}
        />,
      )
      await focus(input())
      expect(await keyDown('Escape')).toBe(false)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(input().value).toBe('cats')
      expect(root()).toHaveAttribute('data-filled')
      expect(ancestor).toHaveBeenCalledTimes(1)
    })

    it('clears and lets the Escape reach the ancestor after allowPropagation()', async () => {
      const onValueChange = vi.fn((_value: string, details: any) => details.allowPropagation())
      const ancestor = vi.fn()
      await render(
        <Search
          rootProps={{ defaultValue: 'cats', onValueChange }}
          wrapperProps={{ onKeyDown: ancestor }}
        />,
      )
      await focus(input())
      expect(await keyDown('Escape')).toBe(false)
      expect(onValueChange.mock.calls[0][1].reason).toBe('escape-key')
      expect(input().value).toBe('')
      expect(ancestor).toHaveBeenCalledTimes(1)
    })

    it.each([
      { name: 'read-only', rootProps: { readOnly: true } },
      { name: 'disabled', rootProps: { disabled: true } },
    ])('does not handle Escape on a filled $name field', async ({ rootProps }) => {
      const onValueChange = vi.fn()
      const ancestor = vi.fn()
      await render(
        <Search
          rootProps={{ defaultValue: 'cats', onValueChange, ...rootProps }}
          wrapperProps={{ onKeyDown: ancestor }}
        />,
      )
      expect(input().value).toBe('cats')
      expect(await dispatchKeyDown('Escape')).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input().value).toBe('cats')
      expect(ancestor).toHaveBeenCalledTimes(1)
    })
  })

  describe('Escape inside a popup', () => {
    it.each([
      { name: 'a Dialog', kind: 'dialog' as const, popup: 'dialog' },
      { name: 'a Popover', kind: 'popover' as const, popup: 'popover' },
    ])(
      'clears on the first Escape and keeps $name open, then closes it on the second',
      async ({ kind, popup }) => {
        const onOpenChange = vi.fn()
        await render(
          <InPopup
            kind={kind}
            rootProps={{ defaultValue: 'cats' }}
            onDialogOpenChange={onOpenChange}
            onPopoverOpenChange={onOpenChange}
          />,
        )
        await settle()
        await focus(input())
        await keyDown('Escape')
        await settle()
        expect(input().value).toBe('')
        expect(onOpenChange).not.toHaveBeenCalled()
        expect(screen.getByTestId(popup)).toBeInTheDocument()

        await keyDown('Escape')
        expect(onOpenChange).toHaveBeenCalledTimes(1)
        expect(onOpenChange.mock.calls[0][0]).toBe(false)
        expect(onOpenChange.mock.calls[0][1].reason).toBe('escape-key')
        await waitFor(() => {
          expect(screen.queryByTestId(popup)).toBe(null)
        })
      },
    )

    it.each([
      { name: 'a Dialog', kind: 'dialog' as const, popup: 'dialog' },
      { name: 'a Popover', kind: 'popover' as const, popup: 'popover' },
    ])('closes $name on the first Escape when escape-key is canceled', async ({ kind, popup }) => {
      const onOpenChange = vi.fn()
      await render(
        <InPopup
          kind={kind}
          rootProps={{ defaultValue: 'cats', onValueChange: cancelOnEscape }}
          onDialogOpenChange={onOpenChange}
          onPopoverOpenChange={onOpenChange}
        />,
      )
      await settle()
      await focus(input())
      await keyDown('Escape')
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0][0]).toBe(false)
      await waitFor(() => {
        expect(screen.queryByTestId(popup)).toBe(null)
      })
    })

    it('dismisses the hovered popover first with focus in the parent dialog', async () => {
      const onDialogOpenChange = vi.fn()
      const onPopoverOpenChange = vi.fn()
      const { user } = await render(
        <InPopup
          kind="popover in dialog"
          hover
          onDialogOpenChange={onDialogOpenChange}
          onPopoverOpenChange={onPopoverOpenChange}
        />,
      )
      await settle()
      const other = screen.getByText('Other')
      await focus(other)
      await user.hover(screen.getByTestId('popover-trigger'))
      await waitFor(() => expect(screen.getByTestId('popover')).toBeInTheDocument())
      await settle()
      expect(other).toHaveFocus()
      onPopoverOpenChange.mockClear()
      await user.keyboard('{Escape}')
      await settle()
      expect(onDialogOpenChange).not.toHaveBeenCalled()
      expect(onPopoverOpenChange).toHaveBeenCalledTimes(1)
      expect(screen.queryByTestId('popover')).toBe(null)
    })

    it('closes a Popover inside a Dialog, then the Dialog, one per Escape after the clear', async () => {
      const onDialogOpenChange = vi.fn()
      const onPopoverOpenChange = vi.fn()
      const { user } = await render(
        <InPopup
          kind="popover in dialog"
          rootProps={{ defaultValue: 'cats' }}
          onDialogOpenChange={onDialogOpenChange}
          onPopoverOpenChange={onPopoverOpenChange}
        />,
      )
      await settle()
      expect(screen.getByTestId('dialog')).toBeInTheDocument()
      await user.click(screen.getByTestId('popover-trigger'))
      await waitFor(() => {
        expect(screen.getByTestId('popover')).toBeInTheDocument()
      })
      await settle()
      onPopoverOpenChange.mockClear()
      await focus(input())
      await keyDown('Escape')
      await settle()
      expect(input().value).toBe('')
      expect(onPopoverOpenChange).not.toHaveBeenCalled()
      expect(onDialogOpenChange).not.toHaveBeenCalled()

      await keyDown('Escape')
      await waitFor(() => {
        expect(screen.queryByTestId('popover')).toBe(null)
      })
      expect(onPopoverOpenChange.mock.calls[0][0]).toBe(false)
      expect(onDialogOpenChange).not.toHaveBeenCalled()
      expect(screen.getByTestId('dialog')).toBeInTheDocument()

      await waitFor(() => {
        expect(screen.getByTestId('popover-trigger')).toHaveFocus()
      })
      await fireEvent.keyDown(screen.getByTestId('popover-trigger'), { key: 'Escape' })
      await waitFor(() => {
        expect(screen.queryByTestId('dialog')).toBe(null)
      })
      expect(onDialogOpenChange.mock.calls[0][0]).toBe(false)
    })
  })

  describe('Enter', () => {
    it('calls onSearch once with the value, reason keyboard, and prevents the default', async () => {
      const onSearch = vi.fn()
      const ancestor = vi.fn()
      await render(
        <Search
          rootProps={{ defaultValue: 'cats', onSearch }}
          wrapperProps={{ onKeyDown: ancestor }}
        />,
      )
      await focus(input())
      expect(await keyDown('Enter')).toBe(false)
      expect(onSearch).toHaveBeenCalledTimes(1)
      const [value, details] = onSearch.mock.calls[0]
      expect(value).toBe('cats')
      expect(details.reason).toBe('keyboard')
      expect(details.event.type).toBe('keydown')
      expect(ancestor).toHaveBeenCalledTimes(1)
    })

    it('calls onSearch with an empty value', async () => {
      const onSearch = vi.fn()
      await render(<Search rootProps={{ onSearch }} />)
      await focus(input())
      expect(await keyDown('Enter')).toBe(false)
      expect(onSearch).toHaveBeenCalledTimes(1)
      expect(onSearch.mock.calls[0][0]).toBe('')
    })

    it('never calls onSearch on typing', async () => {
      const onSearch = vi.fn()
      const { user } = await render(<Search rootProps={{ onSearch }} />)
      await user.click(input())
      await user.keyboard('cats')
      expect(input().value).toBe('cats')
      expect(onSearch).not.toHaveBeenCalled()
      await user.keyboard('{Enter}')
      expect(onSearch).toHaveBeenCalledTimes(1)
    })

    it('does not prevent Enter without onSearch', async () => {
      const onValueChange = vi.fn()
      await render(<Search rootProps={{ defaultValue: 'cats', onValueChange }} />)
      await focus(input())
      expect(await keyDown('Enter')).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input().value).toBe('cats')
    })

    it.each([
      { name: 'read-only', rootProps: { readOnly: true } },
      { name: 'disabled', rootProps: { disabled: true } },
    ])('does not call onSearch or prevent Enter on a $name field', async ({ rootProps }) => {
      const onSearch = vi.fn()
      await render(<Search rootProps={{ defaultValue: 'cats', onSearch, ...rootProps }} />)
      expect(await dispatchKeyDown('Enter')).toBe(true)
      expect(onSearch).not.toHaveBeenCalled()
    })
  })

  describe('IME composition', () => {
    it('holds the composing value without onValueChange or data-filled, and shows the Clear', async () => {
      const onValueChange = vi.fn()
      await render(<Search rootProps={{ onValueChange }} />)
      await focus(input())
      expect(queryClear()).toBe(null)
      await compose('にほん')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input().value).toBe('にほん')
      expect(root()).not.toHaveAttribute('data-filled')
      expect(input()).not.toHaveAttribute('data-filled')
      expect(queryClear()).not.toBe(null)
    })

    it('commits at compositionend with the none reason', async () => {
      const onValueChange = vi.fn()
      await render(<Search rootProps={{ onValueChange }} />)
      await focus(input())
      await compose('にほん')
      await fireEvent.compositionEnd(input(), { data: 'にほん' })
      expect(onValueChange).toHaveBeenCalledTimes(1)
      const [value, details] = onValueChange.mock.calls[0]
      expect(value).toBe('にほん')
      expect(details.reason).toBe('none')
      expect(details.event.type).toBe('compositionend')
      expect(root()).toHaveAttribute('data-filled')
      expect(input().value).toBe('にほん')
    })

    it.each([
      { name: 'Escape with isComposing', init: { key: 'Escape', isComposing: true } },
      { name: 'Escape with keyCode 229', init: { key: 'Escape', keyCode: 229 } },
      { name: 'Enter with which 229', init: { key: 'Enter', which: 229 } },
      { name: 'Enter with isComposing', init: { key: 'Enter', isComposing: true } },
      { name: 'Enter with keyCode 229', init: { key: 'Enter', keyCode: 229 } },
    ])('does not handle $name', async ({ init }) => {
      const onValueChange = vi.fn()
      const onSearch = vi.fn()
      const ancestor = vi.fn()
      await render(
        <Search
          rootProps={{ defaultValue: 'cats', onValueChange, onSearch }}
          wrapperProps={{ onKeyDown: ancestor }}
        />,
      )
      await focus(input())
      const unhandled =
        'which' in init ? composingKey(input(), init.key) : await fireEvent.keyDown(input(), init)
      expect(unhandled).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onSearch).not.toHaveBeenCalled()
      expect(input().value).toBe('cats')
      expect(ancestor).toHaveBeenCalledTimes(1)
    })

    it.each([
      { name: 'Escape', key: 'Escape' },
      { name: 'Enter', key: 'Enter' },
    ])('does not handle $name fired right after compositionend', async ({ key }) => {
      const onValueChange = vi.fn()
      const onSearch = vi.fn()
      await render(<Search rootProps={{ onValueChange, onSearch }} />)
      await focus(input())
      await compose('にほん')
      expect(await endCompositionThenKey('にほん', key)).toBe(true)
      await flushMicrotasks()
      expect(reasons(onValueChange)).toEqual(['none'])
      expect(onSearch).not.toHaveBeenCalled()
      expect(input().value).toBe('にほん')
    })

    it.each([
      { name: 'Escape', key: 'Escape', changes: ['none', 'escape-key'], searches: 0 },
      { name: 'Enter', key: 'Enter', changes: ['none'], searches: 1 },
    ])('handles $name once the composition has ended', async ({ key, changes, searches }) => {
      const onValueChange = vi.fn()
      const onSearch = vi.fn()
      await render(<Search rootProps={{ onValueChange, onSearch }} />)
      await focus(input())
      await compose('にほん')
      await fireEvent.compositionEnd(input(), { data: 'にほん' })
      await settle()
      expect(reasons(onValueChange)).toEqual(['none'])
      expect(await keyDown(key)).toBe(false)
      expect(reasons(onValueChange)).toEqual(changes)
      expect(onSearch).toHaveBeenCalledTimes(searches)
    })
  })

  describe('an Input replaced during a composition', () => {
    function Replaced(props: { field: string; onValueChange: (value: string) => void }) {
      return (
        <SearchField.Root data-testid="root" onValueChange={props.onValueChange}>
          <SearchField.Input key={props.field} data-testid="input" aria-label="Search" />
        </SearchField.Root>
      )
    }

    it('shows the value, not the composed text, and reports what is typed', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await render(<Replaced field="one" onValueChange={onValueChange} />)
      const replaced = input()
      await focus(replaced)
      await compose('にほん')
      await setProps({ field: 'two' })
      expect(input()).not.toBe(replaced)
      expect(input().value).toBe('')

      await fireEvent.input(input(), { target: { value: 'cats' } })
      expect(onValueChange.mock.calls.map((call) => call[0])).toEqual(['cats'])
      expect(root()).toHaveAttribute('data-filled')
    })
  })

  describe('Field', () => {
    it('is named by Field.Label, which does not name the Clear or the Icon', async () => {
      await render(
        <Field.Root name="q">
          <Field.Label data-testid="label">Search</Field.Label>
          <Search rootProps={{ defaultValue: 'cats' }} />
        </Field.Root>,
      )
      expect(screen.getAllByLabelText('Search')).toEqual([input()])
      expect(screen.getByTestId<HTMLLabelElement>('label').htmlFor).toBe(input().id)
      expect(screen.getByRole('button', { name: 'Clear search' })).toBe(clear())
    })

    it('holds the Field.Description and Field.Error ids in aria-describedby', async () => {
      await render(
        <Form errors={{ q: 'No results for that' }}>
          <Field.Root name="q">
            <Field.Label>Search</Field.Label>
            <Search />
            <Field.Description data-testid="description">Search the docs</Field.Description>
            <Field.Error data-testid="error" />
          </Field.Root>
        </Form>,
      )
      const describedBy = (input().getAttribute('aria-describedby') ?? '').split(' ')
      expect(describedBy).toContain(screen.getByTestId('description').id)
      expect(describedBy).toContain(screen.getByTestId('error').id)
      expect(screen.getByTestId('error').textContent).toBe('No results for that')
      expect(input()).toHaveAttribute('aria-invalid', 'true')
    })

    it('sets the Field data attributes on the Input and Field.Root', async () => {
      const { user } = await render(
        <Field.Root name="q" data-testid="field">
          <Search around />
        </Field.Root>,
      )
      const field = screen.getByTestId('field')
      expect(input()).not.toHaveAttribute('data-focused')
      await user.click(input())
      expect(input()).toHaveAttribute('data-focused')
      expect(field).toHaveAttribute('data-focused')
      expect(input()).not.toHaveAttribute('data-dirty')
      await user.keyboard('cats')
      expect(input()).toHaveAttribute('data-dirty')
      expect(input()).toHaveAttribute('data-filled')
      expect(field).toHaveAttribute('data-filled')
      expect(input()).not.toHaveAttribute('data-touched')
      await user.tab()
      expect(screen.getByTestId('after')).toHaveFocus()
      expect(input()).toHaveAttribute('data-touched')
      expect(field).toHaveAttribute('data-touched')
    })

    it.each([
      {
        name: 'a Clear press',
        run: (user: any) => user.click(clear()),
      },
      {
        name: 'an Escape',
        run: () => keyDown('Escape'),
      },
    ])('revalidates at once after $name under validationMode onChange', async ({ run }) => {
      const { user } = await render(
        <Field.Root name="q" validationMode="onChange" data-testid="field">
          <Search rootProps={{ defaultValue: 'cats' }} inputProps={{ required: true }} />
          <Field.Error match="valueMissing" data-testid="error">
            Enter a search term
          </Field.Error>
        </Field.Root>,
      )
      await focus(input())
      expect(screen.queryByTestId('error')).toBe(null)
      await run(user)
      expect(input().value).toBe('')
      await waitFor(() => {
        expect(screen.getByTestId('error').textContent).toBe('Enter a search term')
      })
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
    })

    it('validates the cleared value at the next blur under validationMode onBlur', async () => {
      const { user } = await render(
        <Field.Root name="q" validationMode="onBlur">
          <Search around rootProps={{ defaultValue: 'cats' }} inputProps={{ required: true }} />
          <Field.Error match="valueMissing" data-testid="error">
            Enter a search term
          </Field.Error>
        </Field.Root>,
      )
      await user.click(input())
      await user.click(clear())
      expect(input().value).toBe('')
      expect(input()).toHaveFocus()
      await settle()
      expect(screen.queryByTestId('error')).toBe(null)
      await user.tab()
      expect(screen.getByTestId('after')).toHaveFocus()
      await waitFor(() => {
        expect(screen.getByTestId('error').textContent).toBe('Enter a search term')
      })
    })

    it('commits validation on Enter with onSearch', async () => {
      const validate = vi.fn((_value: unknown) => null)
      const onSearch = vi.fn()
      await render(
        <Field.Root name="q" validate={validate}>
          <Search rootProps={{ defaultValue: 'cats', onSearch }} />
        </Field.Root>,
      )
      await focus(input())
      await settle()
      expect(validate).not.toHaveBeenCalled()
      await keyDown('Enter')
      expect(onSearch).toHaveBeenCalledTimes(1)
      await waitFor(() => {
        expect(validate).toHaveBeenCalledTimes(1)
      })
      expect(validate.mock.lastCall![0]).toBe('cats')
    })

    it('shows Field.Error match="valueMissing" and blocks the Form submit after a clear of a required field', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="q" data-testid="field">
            <Search rootProps={{ defaultValue: 'cats' }} inputProps={{ required: true }} />
            <Field.Error match="valueMissing" data-testid="error">
              Enter a search term
            </Field.Error>
          </Field.Root>
          <button type="submit">submit</button>
        </Form>,
      )
      await user.click(clear())
      expect(input().value).toBe('')
      expect(screen.queryByTestId('error')).toBe(null)
      await user.click(screen.getByText('submit'))
      expect(onFormSubmit).not.toHaveBeenCalled()
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(screen.getByTestId('error').textContent).toBe('Enter a search term')
    })
  })

  describe('form', () => {
    it.each([
      { name: 'type text', type: undefined },
      { name: 'type search', type: 'search' },
    ])('submits the value under its name with $name', async ({ type }) => {
      const { user } = await render(
        <form data-testid="form">
          <Field.Root name="q">
            <Search inputProps={type ? { type } : {}} />
          </Field.Root>
        </form>,
      )
      expect(entries()).toEqual([['q', '']])
      await user.click(input())
      await user.keyboard('cats')
      expect(entries()).toEqual([['q', 'cats']])
      await user.click(clear())
      expect(entries()).toEqual([['q', '']])
    })

    it('passes the value to onFormSubmit', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="q">
            <Search rootProps={{ defaultValue: 'cats' }} />
          </Field.Root>
          <button type="submit">submit</button>
        </Form>,
      )
      await user.click(screen.getByText('submit'))
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit.mock.calls[0][0]).toEqual({ q: 'cats' })
    })
  })

  describe.skipIf(isJSDOM)('implicit submission with real keys', () => {
    it.each([
      { name: 'with a submit button', extra: <button type="submit">submit</button> },
      { name: 'where the Input is the single field', extra: null },
    ])('submits the form on Enter without onSearch $name', async ({ extra }) => {
      const onSubmit = submitted()
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(
        <form onSubmit={onSubmit}>
          <Search rootProps={{ defaultValue: 'cats' }} />
          {extra}
        </form>,
      )
      await focus(input())
      await act(async () => browserUser.keyboard('{Enter}'))
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1)
      })
    })

    it('does not submit a form with a second text field and no submit button on Enter', async () => {
      const onSubmit = submitted()
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(
        <form onSubmit={onSubmit}>
          <Search rootProps={{ defaultValue: 'cats' }} />
          <input type="text" name="other" />
        </form>,
      )
      await focus(input())
      await act(async () => browserUser.keyboard('{Enter}'))
      await settle()
      expect(onSubmit).not.toHaveBeenCalled()
    })

    it('does not submit the form on Enter with onSearch', async () => {
      const onSubmit = submitted()
      const onSearch = vi.fn()
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(
        <form onSubmit={onSubmit}>
          <Search rootProps={{ defaultValue: 'cats', onSearch }} />
          <button type="submit">submit</button>
        </form>,
      )
      await focus(input())
      await act(async () => browserUser.keyboard('{Enter}'))
      await waitFor(() => {
        expect(onSearch).toHaveBeenCalledTimes(1)
      })
      await settle()
      expect(onSubmit).not.toHaveBeenCalled()
    })
  })

  describe.skipIf(isJSDOM)('type search with real keys', () => {
    it('reports one escape-key change and no none change when Escape clears a filled field', async () => {
      const onValueChange = vi.fn()
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(
        <Search
          rootProps={{ defaultValue: 'cats', onValueChange }}
          inputProps={{ type: 'search' }}
        />,
      )
      await focus(input())
      await act(async () => browserUser.keyboard('{Escape}'))
      await waitFor(() => {
        expect(input().value).toBe('')
      })
      await settle()
      expect(reasons(onValueChange)).toEqual(['escape-key'])
    })

    it('keeps the value in the DOM when the Escape clear is canceled', async () => {
      const onValueChange = vi.fn(cancelOnEscape)
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(
        <Search
          rootProps={{ defaultValue: 'cats', onValueChange }}
          inputProps={{ type: 'search' }}
        />,
      )
      await focus(input())
      await act(async () => browserUser.keyboard('{Escape}'))
      await waitFor(() => {
        expect(onValueChange).toHaveBeenCalledTimes(1)
      })
      await settle()
      expect(reasons(onValueChange)).toEqual(['escape-key'])
      expect(input().value).toBe('cats')
    })
  })
})
