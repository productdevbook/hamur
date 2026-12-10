import { Errored, For, createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { reset } from '@hamur/ui-utils/warn'
import { vi } from 'vitest'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { TagsInput } from '../src/tags-input'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 10))
  flush()
}
const q = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const click = async (element: HTMLElement) => {
  element.click()
  await settle()
}
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}
const type = async (input: HTMLInputElement, text: string) => {
  input.value = text
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
  await settle()
}
const rows = (container: Element) => [...container.querySelectorAll<HTMLElement>('[role="row"]')]
const tagTexts = (container: Element) => rows(container).map((row) => row.textContent)

const TOPICS = ['react', 'vue', 'solid']

function tags(values: () => readonly string[], tagProps: (value: string) => object = () => ({})) {
  return (
    <TagsInput.List data-testid="list" aria-label="Topics">
      <For each={values()}>
        {(value) => (
          <TagsInput.Tag data-testid={`tag-${value}`} value={value} {...tagProps(value)}>
            <TagsInput.TagContent data-testid={`content-${value}`}>
              <TagsInput.TagText data-testid={`text-${value}`} />
              <TagsInput.TagEditInput data-testid={`edit-${value}`} />
              <TagsInput.TagRemove data-testid={`remove-${value}`}>x</TagsInput.TagRemove>
            </TagsInput.TagContent>
          </TagsInput.Tag>
        )}
      </For>
    </TagsInput.List>
  )
}

function topics(rootProps: Record<string, unknown> = {}, extra?: () => JSX.Element) {
  const [values, setValues] = createSignal<readonly string[]>(TOPICS)
  return (
    <TagsInput.Root
      data-testid="root"
      value={values()}
      {...rootProps}
      onValueChange={(next: string[], details: { isCanceled: boolean }) => {
        const user = rootProps.onValueChange as ((...args: unknown[]) => void) | undefined
        user?.(next, details)
        if (!('value' in rootProps) && !details.isCanceled) setValues(next)
      }}
    >
      {tags(values)}
      <TagsInput.Input data-testid="input" />
      {extra?.()}
    </TagsInput.Root>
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

describe('TagsInput idioms', () => {
  beforeEach(() => {
    reset()
  })

  it('renders the List as a grid of rows named by the TagText, and the Input described by the count', async () => {
    const { container } = render(() => topics())
    await settle()
    const root = q(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.hasAttribute('role')).toBe(false)
    const list = q(container, 'list')
    expect(list.getAttribute('role')).toBe('grid')
    expect(list.getAttribute('aria-label')).toBe('Topics')
    expect(tagTexts(container)).toEqual(['reactx', 'vuex', 'solidx'])
    const row = q(container, 'tag-vue')
    expect(row.getAttribute('role')).toBe('row')
    expect(row.children).toHaveLength(1)
    expect(q(container, 'content-vue').getAttribute('role')).toBe('gridcell')
    expect(row.getAttribute('aria-labelledby')).toBe(q(container, 'text-vue').id)
    expect(q(container, 'edit-vue')).toBeNull()
    const input = q(container, 'input') as HTMLInputElement
    expect(input.tagName).toBe('INPUT')
    expect(input.type).toBe('text')
    expect(input.getAttribute('autocomplete')).toBe('off')
    const count = input.nextElementSibling as HTMLElement
    expect(count.tagName).toBe('SPAN')
    expect(count.textContent).toBe('3 tags')
    expect(input.getAttribute('aria-describedby')).toBe(count.id)
    expect(count.id).not.toBe('')
    const status = root.nextElementSibling as HTMLElement
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
  })

  it('renders a group with data-empty while the value is empty, and data-filled with tags', async () => {
    const { container } = render(() => topics({ value: [], onValueChange: undefined }))
    await settle()
    expect(q(container, 'list').getAttribute('role')).toBe('group')
    expect(q(container, 'list').hasAttribute('data-empty')).toBe(true)
    expect(q(container, 'root').hasAttribute('data-empty')).toBe(true)
    expect(q(container, 'root').hasAttribute('data-filled')).toBe(false)
    expect((q(container, 'input').nextElementSibling as HTMLElement).textContent).toBe('No tags')
    const filled = render(() => topics())
    await settle()
    expect(q(filled.container, 'root').hasAttribute('data-filled')).toBe(true)
    expect(q(filled.container, 'root').hasAttribute('data-empty')).toBe(false)
  })

  it('adds a tag on Enter and on a delimiter, reporting the reason and the tags added', async () => {
    const onValueChange = vi.fn()
    const onInputValueChange = vi.fn()
    const { container } = render(() => topics({ onValueChange, onInputValueChange }))
    await settle()
    const input = q(container, 'input') as HTMLInputElement
    await type(input, 'svelte')
    expect(onInputValueChange.mock.calls.at(-1)?.[0]).toBe('svelte')
    expect(onInputValueChange.mock.calls.at(-1)?.[1].reason).toBe('input-change')
    await key(input, 'Enter')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual([...TOPICS, 'svelte'])
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(onValueChange.mock.calls[0][1].added).toEqual(['svelte'])
    expect(input.value).toBe('')
    await type(input, 'astro,')
    expect(onValueChange.mock.calls[1][0]).toEqual([...TOPICS, 'svelte', 'astro'])
    expect(onValueChange.mock.calls[1][1].reason).toBe('input-change')
  })

  it('follows a controlled value and inputValue, and a canceled change goes nowhere', async () => {
    const [value, setValue] = createSignal<readonly string[]>(['a'])
    const [text, setText] = createSignal('')
    const onValueChange = vi.fn((_: string[], details: { cancel(): void }) => details.cancel())
    const { container } = render(() =>
      topics({
        get value() {
          return value()
        },
        get inputValue() {
          return text()
        },
        onValueChange,
        onInputValueChange: undefined,
      }),
    )
    await settle()
    const input = q(container, 'input') as HTMLInputElement
    await type(input, 'b')
    expect(input.value).toBe('')
    setText('draft')
    await settle()
    expect(input.value).toBe('draft')
    await key(input, 'Enter')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    setValue(['a', 'b'])
    await settle()
    expect(q(container, 'root').hasAttribute('data-filled')).toBe(true)
    expect((input.nextElementSibling as HTMLElement).textContent).toBe('2 tags')
  })

  it('starts at defaultValue and defaultInputValue', async () => {
    const { container } = render(() => (
      <TagsInput.Root defaultValue={['x', 'y']} defaultInputValue="dra">
        <TagsInput.List aria-label="Topics" data-testid="list">
          <TagsInput.Tag value="x">
            <TagsInput.TagContent>
              <TagsInput.TagText />
            </TagsInput.TagContent>
          </TagsInput.Tag>
          <TagsInput.Tag value="y">
            <TagsInput.TagContent>
              <TagsInput.TagText />
            </TagsInput.TagContent>
          </TagsInput.Tag>
        </TagsInput.List>
        <TagsInput.Input data-testid="input" />
      </TagsInput.Root>
    ))
    await settle()
    expect((q(container, 'input') as HTMLInputElement).value).toBe('dra')
    expect(tagTexts(container)).toEqual(['x', 'y'])
  })

  it('removes with a TagRemove press and Backspace on a tag, naming the tags removed', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => topics({ onValueChange }))
    await settle()
    const remove = q(container, 'remove-vue')
    expect(remove.getAttribute('aria-label')).toBe('Remove')
    expect(remove.getAttribute('aria-labelledby')).toBe(
      `${remove.id} ${q(container, 'text-vue').id}`,
    )
    await click(remove)
    expect(onValueChange.mock.calls[0][0]).toEqual(['react', 'solid'])
    expect(onValueChange.mock.calls[0][1].reason).toBe('chip-remove-press')
    expect(onValueChange.mock.calls[0][1].removed).toEqual(['vue'])
    expect(tagTexts(container)).toEqual(['reactx', 'solidx'])
    const tag = q(container, 'tag-react')
    tag.focus()
    await settle()
    await key(tag, 'Backspace')
    expect(onValueChange.mock.calls[1][0]).toEqual(['solid'])
    expect(onValueChange.mock.calls[1][1].reason).toBe('keyboard')
  })

  it('moves focus to the next tag after a removal and to the Input after the last one', async () => {
    const { container } = render(() => topics({}))
    await settle()
    const react = q(container, 'tag-react')
    react.focus()
    await settle()
    await key(react, 'Backspace')
    expect(document.activeElement).toBe(q(container, 'tag-vue'))
    await key(q(container, 'tag-vue'), 'Backspace')
    expect(document.activeElement).toBe(q(container, 'tag-solid'))
    await key(q(container, 'tag-solid'), 'Backspace')
    expect(document.activeElement).toBe(q(container, 'input'))
  })

  it('refuses a duplicate and a tag past max, reporting each through onTagReject', async () => {
    const onTagReject = vi.fn()
    const onValueChange = vi.fn()
    const { container } = render(() => topics({ onTagReject, onValueChange, max: 4 }))
    await settle()
    const input = q(container, 'input') as HTMLInputElement
    await type(input, 'vue')
    await key(input, 'Enter')
    expect(onValueChange).not.toHaveBeenCalled()
    expect(onTagReject).toHaveBeenCalledTimes(1)
    expect(onTagReject.mock.calls[0][0][0].errors).toEqual(['duplicate'])
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(input.getAttribute('data-rejected')).toBe('duplicate')
    await type(input, 'astro')
    expect(input.hasAttribute('data-rejected')).toBe(false)
    await key(input, 'Enter')
    expect(q(container, 'root').hasAttribute('data-full')).toBe(true)
    await type(input, 'more')
    await key(input, 'Enter')
    expect(onTagReject.mock.calls[1][0][0].errors).toEqual(['too-many-tags'])
  })

  it('runs validateTag, with allowDuplicates and addOnBlur as options', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() =>
      topics({
        onValueChange,
        allowDuplicates: true,
        addOnBlur: false,
        validateTag: (text: string) => text !== 'bad',
      }),
    )
    await settle()
    const input = q(container, 'input') as HTMLInputElement
    await type(input, 'vue')
    await key(input, 'Enter')
    expect(onValueChange.mock.calls[0][0]).toEqual([...TOPICS, 'vue'])
    await type(input, 'bad')
    await key(input, 'Enter')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    await type(input, 'left')
    input.focus()
    input.blur()
    await settle()
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('adds the text left in the Input on blur by default', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => topics({ onValueChange }))
    await settle()
    const input = q(container, 'input') as HTMLInputElement
    input.focus()
    await type(input, 'left')
    input.blur()
    await settle()
    expect(onValueChange.mock.calls[0][0]).toEqual([...TOPICS, 'left'])
    expect(onValueChange.mock.calls[0][1].reason).toBe('input-blur')
  })

  it('splits pasted text at the delimiters and line breaks', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => topics({ onValueChange }))
    await settle()
    const input = q(container, 'input') as HTMLInputElement
    const paste = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent
    Object.defineProperty(paste, 'clipboardData', {
      value: { getData: () => 'a,b\nc' },
    })
    input.dispatchEvent(paste)
    await settle()
    expect(onValueChange.mock.calls[0][0]).toEqual([...TOPICS, 'a', 'b', 'c'])
    expect(onValueChange.mock.calls[0][1].reason).toBe('input-paste')
  })

  it('removes the last tag with Backspace in an empty Input by focusing it first', async () => {
    const { container } = render(() => topics({}))
    await settle()
    const input = q(container, 'input') as HTMLInputElement
    input.focus()
    await key(input, 'Backspace')
    expect(document.activeElement).toBe(q(container, 'tag-solid'))
  })

  it('renders the Clear while there are tags, and removes them all with the clear-press reason', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() =>
      topics({ onValueChange }, () => (
        <TagsInput.Clear data-testid="clear" aria-label="Clear all" />
      )),
    )
    await settle()
    const clear = q(container, 'clear')
    expect(clear.tagName).toBe('BUTTON')
    expect(clear.hasAttribute('data-visible')).toBe(true)
    await click(clear)
    expect(onValueChange.mock.calls[0][0]).toEqual([])
    expect(onValueChange.mock.calls[0][1].reason).toBe('clear-press')
    expect(onValueChange.mock.calls[0][1].removed).toEqual(TOPICS)
    await vi.waitFor(() => expect(q(container, 'clear')).toBeNull())
  })

  it('keeps the Clear with keepMounted and focusable while read-only', async () => {
    const { container } = render(() =>
      topics({ readOnly: true }, () => (
        <TagsInput.Clear data-testid="clear" aria-label="Clear all" keepMounted />
      )),
    )
    await settle()
    const clear = q(container, 'clear')
    expect(clear.getAttribute('aria-disabled')).toBe('true')
    expect(clear.hasAttribute('data-disabled')).toBe(true)
    expect(clear.hasAttribute('disabled')).toBe(false)
  })

  it('edits a tag in place with Enter, and commits the edit', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => topics({ onValueChange, editable: true }))
    await settle()
    const tag = q(container, 'tag-vue')
    tag.focus()
    await settle()
    await key(tag, 'Enter')
    expect(tag.hasAttribute('data-editing')).toBe(true)
    expect(q(container, 'text-vue')).toBeNull()
    const edit = q(container, 'edit-vue') as HTMLInputElement
    expect(edit.getAttribute('aria-label')).toBe('Edit vue')
    expect(edit.value).toBe('vue')
    expect(document.activeElement).toBe(edit)
    edit.value = 'vuejs'
    await key(edit, 'Enter')
    expect(onValueChange.mock.calls[0][0]).toEqual(['react', 'vuejs', 'solid'])
    expect(q(container, 'edit-vuejs')).toBeNull()
    expect(tagTexts(container)).toEqual(['reactx', 'vuejsx', 'solidx'])
  })

  it('cancels an edit with Escape', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => topics({ onValueChange, editable: true }))
    await settle()
    const tag = q(container, 'tag-vue')
    tag.focus()
    await settle()
    await key(tag, 'Enter')
    const edit = q(container, 'edit-vue') as HTMLInputElement
    edit.value = 'changed'
    await key(edit, 'Escape')
    expect(onValueChange).not.toHaveBeenCalled()
    expect(q(container, 'text-vue').textContent).toBe('vue')
  })

  it('submits one hidden input per tag under name, and holds the tags in the Field validation input', async () => {
    const { container } = render(() => topics({ name: 'topics', form: 'f', required: true }))
    await settle()
    const hidden = [...container.querySelectorAll<HTMLInputElement>('input[type="hidden"]')]
    expect(hidden.map((input) => [input.name, input.value, input.getAttribute('form')])).toEqual([
      ['topics', 'react', 'f'],
      ['topics', 'vue', 'f'],
      ['topics', 'solid', 'f'],
    ])
    const validation = container.querySelector<HTMLInputElement>('input[aria-hidden="true"]')!
    expect(validation.tabIndex).toBe(-1)
    expect(validation.required).toBe(false)
    expect(q(container, 'root').hasAttribute('data-required')).toBe(true)
    expect((q(container, 'input') as HTMLInputElement).getAttribute('aria-required')).toBe('true')
    const empty = render(() => topics({ value: [], onValueChange: undefined, required: true }))
    await settle()
    expect(
      empty.container.querySelector<HTMLInputElement>('input[aria-hidden="true"]')!.required,
    ).toBe(true)
    expect(empty.container.querySelectorAll('input[type="hidden"]')).toHaveLength(0)
  })

  it('is disabled and read-only through the Root: no adding, no removing, tags out of the tab order', async () => {
    const onValueChange = vi.fn()
    const off = render(() => topics({ onValueChange, disabled: true }))
    await settle()
    const input = q(off.container, 'input') as HTMLInputElement
    expect(input.disabled).toBe(true)
    expect(q(off.container, 'root').hasAttribute('data-disabled')).toBe(true)
    expect(q(off.container, 'list').getAttribute('aria-disabled')).toBe('true')
    expect(rows(off.container).map((row) => row.getAttribute('tabindex'))).toEqual([
      null,
      null,
      null,
    ])
    off.unmount()
    const locked = render(() => topics({ onValueChange, readOnly: true }))
    await settle()
    const field = q(locked.container, 'input') as HTMLInputElement
    expect(field.readOnly).toBe(true)
    expect(q(locked.container, 'list').getAttribute('aria-readonly')).toBe('true')
    await click(q(locked.container, 'remove-vue'))
    await type(field, 'x')
    await key(field, 'Enter')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('fills actionsRef with an add that runs the text through the rules', async () => {
    const actionsRef: { current: TagsInput.Root.Actions | null } = { current: null }
    const onValueChange = vi.fn()
    render(() => topics({ actionsRef, onValueChange }))
    await settle()
    expect(Object.keys(actionsRef.current ?? {})).toEqual(['add'])
    expect(actionsRef.current!.add('astro')).toBe(true)
    await settle()
    expect(onValueChange.mock.calls[0][0]).toEqual([...TOPICS, 'astro'])
    expect(onValueChange.mock.calls[0][1].reason).toBe('imperative-action')
    expect(actionsRef.current!.add('vue')).toBe(false)
  })

  it('takes the texts from labels', async () => {
    const { container } = render(() =>
      topics({ labels: { remove: 'Retirer', count: '{count} sujets', edit: 'Modifier {name}' } }),
    )
    await settle()
    expect(q(container, 'remove-vue').getAttribute('aria-label')).toBe('Retirer')
    expect((q(container, 'input').nextElementSibling as HTMLElement).textContent).toBe('3 sujets')
  })

  it('is the control of its Field: the label names the Input and the List, the description joins the count', async () => {
    const { container } = render(() => (
      <Field.Root data-testid="field" name="topics">
        <Field.Label data-testid="label">Topics</Field.Label>
        <TagsInput.Root data-testid="root" defaultValue={['react']}>
          <TagsInput.List data-testid="list">
            <TagsInput.Tag value="react">
              <TagsInput.TagContent>
                <TagsInput.TagText />
              </TagsInput.TagContent>
            </TagsInput.Tag>
          </TagsInput.List>
          <TagsInput.Input data-testid="input" />
        </TagsInput.Root>
        <Field.Description data-testid="description">Press Enter to add one</Field.Description>
      </Field.Root>
    ))
    await settle()
    const input = q(container, 'input') as HTMLInputElement
    const label = q(container, 'label')
    expect(input.getAttribute('aria-labelledby')).toBe(label.id)
    expect(q(container, 'list').getAttribute('aria-labelledby')).toBe(label.id)
    expect(input.id).not.toBe('')
    expect(label.getAttribute('for')).toBe(input.id)
    const count = input.nextElementSibling as HTMLElement
    expect(input.getAttribute('aria-describedby')).toBe(
      `${count.id} ${q(container, 'description').id}`,
    )
    expect(q(container, 'root').hasAttribute('data-filled')).toBe(true)
    expect(q(container, 'root').hasAttribute('data-dirty')).toBe(false)
    const hidden = container.querySelector<HTMLInputElement>('input[type="hidden"]')!
    expect(hidden.name).toBe('topics')
    await type(input, 'vue,')
    expect(q(container, 'root').hasAttribute('data-dirty')).toBe(true)
    input.focus()
    await settle()
    expect(q(container, 'root').hasAttribute('data-focused')).toBe(true)
    input.blur()
    await settle()
    expect(q(container, 'root').hasAttribute('data-touched')).toBe(true)
  })

  it('validates inside a Form and shows the Field error', async () => {
    const { container } = render(() => (
      <Form>
        <Field.Root
          name="topics"
          validate={(value) => (Array.isArray(value) && value.length ? null : 'Add one')}
        >
          <TagsInput.Root data-testid="root" defaultValue={[]}>
            <TagsInput.List aria-label="Topics" />
            <TagsInput.Input data-testid="input" />
          </TagsInput.Root>
          <Field.Error data-testid="error" match />
        </Field.Root>
        <button type="submit" data-testid="submit" />
      </Form>
    ))
    await settle()
    await click(q(container, 'submit'))
    await settle()
    expect(q(container, 'error')?.textContent).toBe('Add one')
    expect(q(container, 'root').hasAttribute('data-invalid')).toBe(true)
  })

  it('gives className, style, children and render a function of the part state', async () => {
    const { container } = render(() => (
      <TagsInput.Root
        data-testid="root"
        defaultValue={['a']}
        className={(state: { filled: boolean }) => `root-${state.filled}`}
      >
        <TagsInput.List
          aria-label="Topics"
          style={(state: { empty: boolean }) => ({ outline: state.empty ? 'none' : '1px solid' })}
          data-testid="list"
        >
          <TagsInput.Tag
            value="a"
            data-testid="tag"
            render={(props: Record<string, unknown>, state: { removable: boolean }) => (
              <section {...props} data-rendered={String(state.removable)} />
            )}
          >
            <TagsInput.TagContent>
              <TagsInput.TagText>
                {(state: { removable: boolean }) => `removable ${state.removable}`}
              </TagsInput.TagText>
            </TagsInput.TagContent>
          </TagsInput.Tag>
        </TagsInput.List>
        <TagsInput.Input
          data-testid="input"
          className={(state: { rejected: string | null }) => `input-${state.rejected}`}
        />
      </TagsInput.Root>
    ))
    await settle()
    expect(q(container, 'root').className).toBe('root-true')
    expect(q(container, 'list').style.outlineStyle).toBe('solid')
    const tag = q(container, 'tag')
    expect(tag.tagName).toBe('SECTION')
    expect(tag.getAttribute('role')).toBe('row')
    expect(tag.getAttribute('data-rendered')).toBe('true')
    expect(tag.textContent).toBe('removable true')
    expect(q(container, 'input').className).toBe('input-null')
  })

  it('renders a function child of the Root with its state', async () => {
    const { container } = render(() => (
      <TagsInput.Root data-testid="root" defaultValue={['a', 'b']}>
        {(state: { empty: boolean; full: boolean }) => (
          <TagsInput.List aria-label="Topics" data-testid={`list-${state.empty}-${state.full}`} />
        )}
      </TagsInput.Root>
    ))
    await settle()
    expect(q(container, 'list-false-false')).not.toBeNull()
  })

  it('merges the author attributes and handlers, and calls refs with the elements', async () => {
    const onKeyDown = vi.fn()
    const onFocus = vi.fn()
    let root: HTMLElement | undefined
    let input: HTMLElement | undefined
    const { container } = render(() => (
      <TagsInput.Root
        data-testid="root"
        defaultValue={['a']}
        ref={(element: HTMLElement) => (root = element)}
        data-extra="x"
      >
        <TagsInput.List aria-label="Topics" />
        <TagsInput.Input
          ref={(element: HTMLElement) => (input = element)}
          onKeyDown={onKeyDown}
          onFocus={onFocus}
          aria-describedby="hint"
          placeholder="Add"
          id="my-input"
        />
      </TagsInput.Root>
    ))
    await settle()
    expect(root).toBe(q(container, 'root'))
    expect(root?.getAttribute('data-extra')).toBe('x')
    expect(input?.id).toBe('my-input')
    expect(input?.getAttribute('placeholder')).toBe('Add')
    expect(input?.getAttribute('aria-describedby')).toBe('hint')
    input!.focus()
    await key(input!, 'a')
    expect(onFocus).toHaveBeenCalledTimes(1)
    expect(onKeyDown).toHaveBeenCalledTimes(1)
  })

  it('focuses the Input on a press in the empty area of the Root', async () => {
    const { container } = render(() => topics())
    await settle()
    q(container, 'root').dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true, cancelable: true }),
    )
    await settle()
    expect(document.activeElement).toBe(q(container, 'input'))
  })

  it('warns when the Tags are not the only element child of a Tag, and when a part is outside a Tag', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() => (
      <TagsInput.Root defaultValue={['a']}>
        <TagsInput.List aria-label="Topics">
          <TagsInput.Tag value="a">
            <TagsInput.TagText>a</TagsInput.TagText>
          </TagsInput.Tag>
        </TagsInput.List>
        <TagsInput.TagRemove />
        <TagsInput.TagEditInput />
        <TagsInput.Input />
      </TagsInput.Root>
    ))
    await settle()
    const texts = warnSpy.mock.calls.map((call) => String(call[0]))
    warnSpy.mockRestore()
    expect(
      texts.filter((text) => text.includes('must have exactly one <TagsInput.TagContent>')),
    ).toHaveLength(1)
    expect(
      texts.filter((text) => text.includes('<TagsInput.TagRemove> must be placed within')),
    ).toHaveLength(1)
    expect(
      texts.filter((text) => text.includes('<TagsInput.TagEditInput> must be placed within')),
    ).toHaveLength(1)
  })

  it('warns when the List has no accessible name, and when the Clear has none', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() => (
      <TagsInput.Root defaultValue={['a']}>
        <TagsInput.List />
        <TagsInput.Input />
        <TagsInput.Clear />
      </TagsInput.Root>
    ))
    await settle()
    const texts = warnSpy.mock.calls.map((call) => String(call[0]))
    warnSpy.mockRestore()
    expect(texts.filter((text) => text.includes('no accessible name'))).toHaveLength(2)
  })

  it('throws outside a Root, naming the parts that need one', () => {
    for (const part of [
      () => <TagsInput.List />,
      () => <TagsInput.Tag value="a" />,
      () => <TagsInput.Input />,
      () => <TagsInput.Clear />,
    ]) {
      expect(message(part)).toBe(
        'Base UI: TagsInputRootContext is missing. TagsInput parts must be placed within <TagsInput.Root>.',
      )
    }
  })
})
