import { Errored, createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { reset } from '@hamur/ui-utils/warn'
import { vi } from 'vitest'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { MentionInput } from '../src/mention-input'

beforeEach(() => {
  reset()
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
})

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 30))
  flush()
}
const until = async (condition: () => boolean) => {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    flush()
  }
}
const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const options = () => Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'))
const texts = () => options().map((element) => element.textContent)
const field = () => byId('input') as HTMLTextAreaElement

const ITEMS = ['alice', 'bob', 'carla']

function mention(
  rootProps: Record<string, unknown> = {},
  inputProps: Record<string, unknown> = {},
) {
  return (
    <MentionInput.Root items={ITEMS} {...rootProps}>
      <MentionInput.Input data-testid="input" aria-label="Comment" {...inputProps} />
      <MentionInput.Portal>
        <MentionInput.Positioner data-testid="positioner">
          <MentionInput.Popup data-testid="popup">
            <MentionInput.Empty data-testid="empty">No results</MentionInput.Empty>
            <MentionInput.List data-testid="list">
              {(item: string) => (
                <MentionInput.Item value={item} data-testid={item}>
                  {item}
                </MentionInput.Item>
              )}
            </MentionInput.List>
          </MentionInput.Popup>
        </MentionInput.Positioner>
      </MentionInput.Portal>
    </MentionInput.Root>
  )
}

const message = (node: () => JSX.Element) => {
  const { container, unmount } = render(() => (
    <Errored fallback={(error) => String((error() as Error).message)}>{node()}</Errored>
  ))
  flush()
  const text = container.textContent
  unmount()
  return text
}

const typeInto = async (user: ReturnType<typeof userEvent.setup>, text: string) => {
  await user.click(field())
  await user.keyboard(text)
  await settle()
}

describe('MentionInput idioms', () => {
  it('renders a textarea with the list ARIA and the status region, and no popup while closed', async () => {
    const { container } = render(() => mention())
    await settle()
    const input = field()
    expect(input.tagName).toBe('TEXTAREA')
    expect(input.hasAttribute('role')).toBe(false)
    expect(input.hasAttribute('aria-expanded')).toBe(false)
    expect(input.getAttribute('aria-autocomplete')).toBe('list')
    expect(input.getAttribute('aria-haspopup')).toBe('listbox')
    expect(input.getAttribute('autocomplete')).toBe('off')
    expect(input.hasAttribute('data-trigger')).toBe(false)
    expect(input.value).toBe('')
    expect(byId('popup')).toBeNull()
    const status = container.querySelector('[role="status"]') as HTMLElement
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.hasAttribute('data-testid')).toBe(false)
  })

  it('opens on a trigger character, filters by the text after it and reports the query', async () => {
    const onQueryChange = vi.fn()
    const onOpenChange = vi.fn()
    render(() => mention({ onQueryChange, onOpenChange }))
    await settle()
    const user = userEvent.setup()
    await typeInto(user, 'hi @a')
    await until(() => options().length > 0)
    await settle()
    expect(texts()).toEqual(['alice', 'carla'])
    expect(field().getAttribute('data-trigger')).toBe('@')
    expect(field().getAttribute('aria-controls')).toBe(byId('list')!.id)
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('input-change')
    const last = onQueryChange.mock.calls.at(-1)!
    expect(last[0]).toMatchObject({ trigger: '@', text: 'a', start: 3 })
    await user.keyboard('l')
    await settle()
    expect(texts()).toEqual(['alice'])
    await user.keyboard('{Backspace}{Backspace}{Backspace}{Backspace}')
    await settle()
    await until(() => !byId('popup'))
    expect(byId('popup')).toBeNull()
    expect(onQueryChange.mock.calls.at(-1)![0]).toBeNull()
  })

  it('inserts a pressed item in place of the trigger and the query, with the reason, and closes', async () => {
    const onValueChange = vi.fn()
    const onItemInsert = vi.fn()
    render(() => mention({ onValueChange, onItemInsert }))
    const user = userEvent.setup()
    await typeInto(user, 'hi @a')
    await until(() => options().length > 0)
    await user.click(byId('carla')!)
    await settle()
    expect(field().value).toBe('hi @carla ')
    expect(onItemInsert).toHaveBeenCalledTimes(1)
    expect(onItemInsert.mock.calls[0][0]).toBe('carla')
    expect(onValueChange.mock.calls.at(-1)![0]).toBe('hi @carla ')
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('item-press')
    await until(() => !byId('popup'))
    expect(byId('popup')).toBeNull()
  })

  it('moves the highlight with the arrow keys and inserts the highlighted item on Enter', async () => {
    render(() => mention())
    const user = userEvent.setup()
    const highlighted = () =>
      options().find((option) => option.id === field().getAttribute('aria-activedescendant'))
    await typeInto(user, '@')
    await until(() => options().length > 0)
    await user.keyboard('{ArrowDown}')
    await settle()
    const first = highlighted()
    expect(first).toBeDefined()
    await user.keyboard('{ArrowDown}')
    await settle()
    const second = highlighted()
    expect(second).toBeDefined()
    expect(second).not.toBe(first)
    const text = second!.textContent
    await user.keyboard('{Enter}')
    await settle()
    expect(field().value).toBe(`@${text} `)
  })

  it('closes on Escape and keeps the text', async () => {
    render(() => mention())
    const user = userEvent.setup()
    await typeInto(user, '@')
    await until(() => options().length > 0)
    await user.keyboard('{Escape}')
    await settle()
    await until(() => !byId('popup'))
    expect(byId('popup')).toBeNull()
    expect(field().value).toBe('@')
  })

  it('highlights the first item while typing with autoHighlight and inserts it on Enter', async () => {
    render(() => mention({ autoHighlight: true }))
    const user = userEvent.setup()
    await typeInto(user, '@b')
    await until(() => options().length > 0)
    await settle()
    expect(options()[0].hasAttribute('data-highlighted')).toBe(true)
    await user.keyboard('{Enter}')
    await settle()
    expect(field().value).toBe('@bob ')
  })

  it('follows a controlled value, and a change the app does not take leaves the text', async () => {
    const [value, setValue] = createSignal('start')
    const onValueChange = vi.fn()
    render(() =>
      mention({
        get value() {
          return value()
        },
        onValueChange,
      }),
    )
    await settle()
    expect(field().value).toBe('start')
    const user = userEvent.setup()
    await user.click(field())
    await user.keyboard('x')
    await settle()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('startx')
    expect(onValueChange.mock.calls[0][1].reason).toBe('input-change')
    expect(field().value).toBe('start')
    setValue('other')
    await settle()
    expect(field().value).toBe('other')
  })

  it('starts at defaultValue and keeps the typed text uncontrolled', async () => {
    render(() => mention({ defaultValue: 'Hi ' }))
    await settle()
    expect(field().value).toBe('Hi ')
    const user = userEvent.setup()
    await user.click(field())
    await user.keyboard('there')
    await settle()
    expect(field().value).toBe('Hi there')
  })

  it('reads several triggers, the insert text and the suffix from the props', async () => {
    render(() =>
      mention({
        trigger: ['@', { char: '#', startOfLine: false }],
        insertSuffix: '!',
        itemToInsertText: (item: string, trigger: string) => `${trigger}<${item}>`,
      }),
    )
    const user = userEvent.setup()
    await typeInto(user, '#b')
    await until(() => options().length > 0)
    expect(field().getAttribute('data-trigger')).toBe('#')
    await user.click(byId('bob')!)
    await settle()
    expect(field().value).toBe('#<bob>!')
  })

  it('shows the Empty part when nothing matches, with data-list-empty on the field', async () => {
    render(() => mention())
    const user = userEvent.setup()
    await typeInto(user, '@zzz')
    await until(() => Boolean(byId('empty')))
    await settle()
    expect(field().hasAttribute('data-list-empty')).toBe(true)
  })

  it('does not open while disabled or read-only', async () => {
    const off = render(() => mention({ disabled: true }))
    await settle()
    expect(field().disabled).toBe(true)
    expect(field().hasAttribute('data-disabled')).toBe(true)
    off.unmount()
    render(() => mention({ readOnly: true, defaultValue: '@a' }))
    await settle()
    expect(field().readOnly).toBe(true)
    const user = userEvent.setup()
    await user.click(field())
    await user.keyboard('{End}')
    await settle()
    expect(byId('popup')).toBeNull()
  })

  it('gives actionsRef close, unmount and insertTrigger', async () => {
    const actionsRef = { current: null as Record<string, () => unknown> | null }
    render(() => mention({ actionsRef }))
    await settle()
    expect(actionsRef.current).toEqual({
      close: expect.any(Function),
      insertTrigger: expect.any(Function),
      unmount: expect.any(Function),
    })
    field().focus()
    ;(actionsRef.current!.insertTrigger as (trigger: string) => void)('@')
    await until(() => options().length > 0)
    expect(field().value).toBe('@')
    expect(options().length).toBe(3)
    actionsRef.current!.close()
    await until(() => !byId('popup'))
    expect(byId('popup')).toBeNull()
  })

  it('renders an input element with the combobox role when render makes one', async () => {
    render(() =>
      mention(
        {},
        {
          render: (props: Record<string, unknown>) => <input {...props} />,
        },
      ),
    )
    await settle()
    const input = byId('input') as HTMLInputElement
    expect(input.tagName).toBe('INPUT')
    expect(input.getAttribute('role')).toBe('combobox')
    expect(input.getAttribute('aria-expanded')).toBe('false')
    expect(input.hasAttribute('aria-haspopup')).toBe(false)
    const user = userEvent.setup()
    await user.click(input)
    await user.keyboard('@a')
    await until(() => options().length > 0)
    expect(input.getAttribute('aria-expanded')).toBe('true')
  })

  it('aligns the popup to the start by default and takes align and the author props', async () => {
    render(() => mention({ defaultValue: '@' }))
    const user = userEvent.setup()
    await user.click(field())
    await user.keyboard('a')
    await until(() => options().length > 0)
    expect(byId('positioner')!.getAttribute('data-align')).toBe('start')
    expect(byId('popup')!.getAttribute('role')).toBe('presentation')
    expect(byId('list')!.getAttribute('role')).toBe('listbox')
  })

  it('gives every part the Root state with its own in className, style and render', async () => {
    const seen: { trigger: string | null; value: string }[] = []
    render(() => (
      <MentionInput.Root items={ITEMS}>
        <MentionInput.Input
          data-testid="input"
          aria-label="Comment"
          className={(state: { trigger: string | null }) => `input-${state.trigger}`}
        />
        <MentionInput.Portal>
          <MentionInput.Positioner
            data-testid="positioner"
            className={(state: { trigger: string | null }) => `positioner-${state.trigger}`}
          >
            <MentionInput.Popup
              data-testid="popup"
              className={(state: { trigger: string | null; open: boolean }) =>
                `popup-${state.trigger}-${state.open}`
              }
              style={(state: { query: { text: string } | null }) => ({
                'outline-offset': state.query?.text === 'a' ? '1px' : '0px',
              })}
              render={(
                props: Record<string, unknown>,
                state: { trigger: string | null; value: string },
              ) => {
                seen.push(state)
                return <div {...props} />
              }}
            >
              <MentionInput.List>
                {(item: string) => <MentionInput.Item value={item}>{item}</MentionInput.Item>}
              </MentionInput.List>
            </MentionInput.Popup>
          </MentionInput.Positioner>
        </MentionInput.Portal>
      </MentionInput.Root>
    ))
    await settle()
    expect(field().className).toBe('input-null')
    const user = userEvent.setup()
    await typeInto(user, '@a')
    await until(() => options().length > 0)
    await settle()
    expect(field().className).toBe('input-@')
    expect(byId('positioner')!.className).toBe('positioner-@')
    expect(byId('popup')!.className).toBe('popup-@-true')
    expect(byId('popup')!.style.outlineOffset).toBe('1px')
    const state = seen.at(-1)!
    expect(state.trigger).toBe('@')
    expect(state.value).toBe('@a')
  })

  it('keeps the author attributes, handlers, refs and inputRef on the field', async () => {
    let element: HTMLElement | undefined
    const inputRef = { current: null as HTMLElement | null }
    const onKeyDown = vi.fn()
    const onFocus = vi.fn()
    const handler = vi.fn()
    render(() =>
      mention(
        { inputRef },
        {
          id: 'my-input',
          placeholder: 'Write',
          'data-extra': 'x',
          ref: (target: HTMLElement) => (element = target),
          onKeyDown,
          onFocus,
          onClick: [handler, 'data'],
        },
      ),
    )
    await settle()
    expect(element).toBe(field())
    expect(inputRef.current).toBe(field())
    expect(field().id).toBe('my-input')
    expect(field().getAttribute('placeholder')).toBe('Write')
    expect(field().getAttribute('data-extra')).toBe('x')
    const user = userEvent.setup()
    await user.click(field())
    await user.keyboard('a')
    expect(onFocus).toHaveBeenCalledTimes(1)
    expect(onKeyDown).toHaveBeenCalledTimes(1)
    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler.mock.calls[0][0]).toBe('data')
  })

  it('is the control of its Field: the label names it, it takes the Field name, dirty, touched and focused', async () => {
    render(() => (
      <Field.Root name="comment">
        <Field.Label data-testid="label">Comment</Field.Label>
        <MentionInput.Root items={ITEMS}>
          <MentionInput.Input data-testid="input" />
        </MentionInput.Root>
        <Field.Description data-testid="description">Mention people</Field.Description>
      </Field.Root>
    ))
    await settle()
    expect(field().getAttribute('aria-labelledby')).toBe(byId('label')!.id)
    expect(byId('label')!.getAttribute('for')).toBe(field().id)
    expect(field().getAttribute('name')).toBe('comment')
    expect(field().getAttribute('aria-describedby')).toBe(byId('description')!.id)
    expect(field().hasAttribute('data-dirty')).toBe(false)
    const user = userEvent.setup()
    await user.click(field())
    await settle()
    expect(field().hasAttribute('data-focused')).toBe(true)
    await user.keyboard('hi')
    await settle()
    expect(field().hasAttribute('data-filled')).toBe(true)
    expect(field().hasAttribute('data-dirty')).toBe(true)
    field().blur()
    await settle()
    expect(field().hasAttribute('data-touched')).toBe(true)
    expect(field().hasAttribute('data-focused')).toBe(false)
  })

  it('validates inside a Form and shows the Field error', async () => {
    const { container } = render(() => (
      <Form>
        <Field.Root
          name="comment"
          validate={(value) => (typeof value === 'string' && value ? null : 'Write something')}
        >
          <MentionInput.Root items={ITEMS}>
            <MentionInput.Input data-testid="input" aria-label="Comment" />
          </MentionInput.Root>
          <Field.Error data-testid="error" match />
        </Field.Root>
        <button type="submit" data-testid="submit" />
      </Form>
    ))
    await settle()
    byId('submit')!.click()
    await settle()
    expect(container.querySelector('[data-testid="error"]')?.textContent).toBe('Write something')
    expect(field().hasAttribute('data-invalid')).toBe(true)
  })

  it('marks the field invalid and focuses it after an invalid Form submit', async () => {
    render(() => (
      <Form>
        <Field.Root
          name="comment"
          validate={(value) => (typeof value === 'string' && value ? null : 'Write something')}
        >
          <MentionInput.Root items={ITEMS}>
            <MentionInput.Input data-testid="input" aria-label="Comment" />
          </MentionInput.Root>
        </Field.Root>
        <button type="submit" data-testid="submit" />
      </Form>
    ))
    await settle()
    expect(field().hasAttribute('aria-invalid')).toBe(false)
    byId('submit')!.click()
    await settle()
    expect(field().getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(field())
  })

  it('gives the field the Root name and form', async () => {
    render(() => mention({ name: 'comment', form: 'f1', required: true }))
    await settle()
    expect(field().getAttribute('name')).toBe('comment')
    expect(field().getAttribute('form')).toBe('f1')
    expect(field().required).toBe(true)
  })

  it('goes back to defaultValue on the reset of its form', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => (
      <form data-testid="form">{mention({ defaultValue: 'Hi ', onValueChange })}</form>
    ))
    await settle()
    const user = userEvent.setup()
    await user.click(field())
    await user.keyboard('there')
    await settle()
    expect(field().value).toBe('Hi there')
    ;(container.querySelector('form') as HTMLFormElement).reset()
    await settle()
    expect(field().value).toBe('Hi ')
    expect(onValueChange.mock.calls.at(-1)![0]).toBe('Hi ')
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('none')
  })

  it('closes the popup when focus leaves the field, with the focus-out reason', async () => {
    const onOpenChange = vi.fn()
    render(() => (
      <>
        {mention({ onOpenChange })}
        <button data-testid="away">away</button>
      </>
    ))
    const user = userEvent.setup()
    await typeInto(user, '@a')
    await until(() => options().length > 0)
    byId('away')!.focus()
    await settle()
    await until(() => !byId('popup'))
    expect(byId('popup')).toBeNull()
    expect(onOpenChange.mock.calls.at(-1)![0]).toBe(false)
    expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('focus-out')
  })

  it('takes disabled from its Field', async () => {
    render(() => (
      <Field.Root disabled>
        <MentionInput.Root items={ITEMS}>
          <MentionInput.Input data-testid="input" aria-label="Comment" />
        </MentionInput.Root>
      </Field.Root>
    ))
    await settle()
    expect(field().disabled).toBe(true)
  })

  it('warns when there is no Input, more than one Input, an invalid trigger, or the Input has no name', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const none = render(() => (
      <MentionInput.Root items={ITEMS}>
        <span />
      </MentionInput.Root>
    ))
    await settle()
    none.unmount()
    const two = render(() => (
      <MentionInput.Root items={ITEMS} trigger="ab">
        <MentionInput.Input aria-label="one" />
        <MentionInput.Input aria-label="two" />
      </MentionInput.Root>
    ))
    await settle()
    two.unmount()
    render(() => (
      <MentionInput.Root items={ITEMS}>
        <MentionInput.Input />
      </MentionInput.Root>
    ))
    await settle()
    const errors = error.mock.calls.map((call) => String(call[0]))
    const warnings = warn.mock.calls.map((call) => String(call[0]))
    error.mockRestore()
    warn.mockRestore()
    expect(errors.filter((text) => text.includes('has no MentionInput.Input'))).toHaveLength(1)
    expect(errors.filter((text) => text.includes('more than one MentionInput.Input'))).toHaveLength(
      1,
    )
    expect(errors.filter((text) => text.includes('trigger'))).toHaveLength(1)
    expect(warnings.filter((text) => text.includes('no accessible name'))).toHaveLength(1)
  })

  it('throws outside a Root, naming the missing context', () => {
    for (const part of [
      () => <MentionInput.Input />,
      () => <MentionInput.Popup />,
      () => <MentionInput.List />,
    ]) {
      expect(message(part)).toMatch(/^Base UI: \w+RootContext is missing\./)
    }
  })
})
