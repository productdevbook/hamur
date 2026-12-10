import { Errored, For, createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { reset } from '@hamur/ui-utils/warn'
import { vi } from 'vitest'
import { TagGroup } from '../src/tag-group'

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
const rows = (container: Element) => [...container.querySelectorAll<HTMLElement>('[role="row"]')]
const stops = (container: Element) => rows(container).map((row) => row.getAttribute('tabindex'))

const FILTERS = ['open', 'bug', 'docs']

function group(
  rootProps: Record<string, unknown> = {},
  values: () => string[] = () => FILTERS,
  tagProps: (value: string) => Record<string, unknown> = () => ({}),
) {
  return (
    <TagGroup.Root data-testid="root" aria-label="Filters" {...rootProps}>
      <For each={values()}>
        {(value) => (
          <TagGroup.Tag data-testid={`tag-${value}`} value={value} {...tagProps(value)}>
            <TagGroup.TagContent data-testid={`content-${value}`}>
              <TagGroup.TagText data-testid={`text-${value}`} />
              <TagGroup.TagRemove data-testid={`remove-${value}`}>x</TagGroup.TagRemove>
            </TagGroup.TagContent>
          </TagGroup.Tag>
        )}
      </For>
      <TagGroup.Empty data-testid="empty">No filters</TagGroup.Empty>
    </TagGroup.Root>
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

describe('TagGroup idioms', () => {
  beforeEach(() => {
    reset()
  })

  it('renders the Root as a grid of rows with one gridcell each, named by the TagText', async () => {
    const { container } = render(() => group())
    await settle()
    const root = q(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('grid')
    expect(root.getAttribute('aria-label')).toBe('Filters')
    expect(rows(container).map((row) => row.textContent)).toEqual(['openx', 'bugx', 'docsx'])
    const row = q(container, 'tag-bug')
    expect(row.tagName).toBe('DIV')
    expect(row.getAttribute('role')).toBe('row')
    expect(row.children).toHaveLength(1)
    expect(row.firstElementChild).toBe(q(container, 'content-bug'))
    expect(q(container, 'content-bug').getAttribute('role')).toBe('gridcell')
    const text = q(container, 'text-bug')
    expect(text.tagName).toBe('SPAN')
    expect(text.textContent).toBe('bug')
    expect(text.id).not.toBe('')
    expect(row.getAttribute('aria-labelledby')).toBe(text.id)
    expect(row.hasAttribute('aria-selected')).toBe(false)
    expect(root.hasAttribute('data-empty')).toBe(false)
  })

  it('keeps one tab stop on the first tag and moves focus with the arrow keys', async () => {
    const { container } = render(() => group())
    await settle()
    expect(stops(container)).toEqual(['0', '-1', '-1'])
    const first = q(container, 'tag-open')
    first.focus()
    await settle()
    await key(first, 'ArrowRight')
    expect(document.activeElement).toBe(q(container, 'tag-bug'))
    expect(stops(container)).toEqual(['-1', '0', '-1'])
    expect(q(container, 'tag-bug').hasAttribute('data-highlighted')).toBe(true)
    await key(q(container, 'tag-bug'), 'ArrowLeft')
    expect(document.activeElement).toBe(first)
    await key(first, 'ArrowLeft')
    expect(document.activeElement).toBe(first)
  })

  it('wraps the arrow keys with loopFocus', async () => {
    const { container } = render(() => group({ loopFocus: true }))
    await settle()
    const first = q(container, 'tag-open')
    first.focus()
    await settle()
    await key(first, 'ArrowLeft')
    expect(document.activeElement).toBe(q(container, 'tag-docs'))
  })

  it('renders the Empty part and a group role while there are no tags, following the tags', async () => {
    const [values, setValues] = createSignal<string[]>([])
    const { container } = render(() => group({}, values))
    await settle()
    const root = q(container, 'root')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.hasAttribute('data-empty')).toBe(true)
    expect(q(container, 'empty').textContent).toBe('No filters')
    expect(q(container, 'empty').hasAttribute('role')).toBe(false)
    setValues(['open'])
    await settle()
    expect(root.getAttribute('role')).toBe('grid')
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(q(container, 'empty')).toBeNull()
    setValues([])
    await settle()
    expect(q(container, 'empty')).not.toBeNull()
    expect(root.getAttribute('role')).toBe('group')
  })

  it('selects an uncontrolled value on a press and reports the pointer reason', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => group({ selectable: true, onValueChange }))
    await settle()
    const root = q(container, 'root')
    expect(root.hasAttribute('data-selectable')).toBe(true)
    expect(q(container, 'tag-bug').getAttribute('aria-selected')).toBe('false')
    await click(q(container, 'tag-bug'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('bug')
    expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    expect(q(container, 'tag-bug').getAttribute('aria-selected')).toBe('true')
    expect(q(container, 'tag-bug').hasAttribute('data-selected')).toBe(true)
    expect(q(container, 'tag-open').getAttribute('aria-selected')).toBe('false')
    expect(stops(container)).toEqual(['-1', '0', '-1'])
  })

  it('selects several tags with multiple and starts at defaultValue', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() =>
      group({ selectable: true, multiple: true, defaultValue: ['open'], onValueChange }),
    )
    await settle()
    const root = q(container, 'root')
    expect(root.getAttribute('aria-multiselectable')).toBe('true')
    expect(root.hasAttribute('data-multiple')).toBe(true)
    expect(q(container, 'tag-open').getAttribute('aria-selected')).toBe('true')
    await click(q(container, 'tag-docs'))
    expect(onValueChange.mock.calls[0][0]).toEqual(['open', 'docs'])
    expect(q(container, 'tag-docs').getAttribute('aria-selected')).toBe('true')
    await click(q(container, 'tag-open'))
    expect(onValueChange.mock.calls[1][0]).toEqual(['docs'])
    expect(q(container, 'tag-open').getAttribute('aria-selected')).toBe('false')
  })

  it('keeps a controlled value until the app changes it, and a canceled change goes nowhere', async () => {
    const [value, setValue] = createSignal('open')
    const onValueChange = vi.fn((_: string, details: { cancel(): void }) => details.cancel())
    const { container } = render(() =>
      group({
        selectable: true,
        get value() {
          return value()
        },
        onValueChange,
      }),
    )
    await settle()
    expect(q(container, 'tag-open').getAttribute('aria-selected')).toBe('true')
    await click(q(container, 'tag-docs'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(q(container, 'tag-docs').getAttribute('aria-selected')).toBe('false')
    expect(q(container, 'tag-open').getAttribute('aria-selected')).toBe('true')
    setValue('docs')
    await settle()
    expect(q(container, 'tag-docs').getAttribute('aria-selected')).toBe('true')
    expect(q(container, 'tag-open').getAttribute('aria-selected')).toBe('false')
  })

  it('runs onAction on a press of a tag that does not select, with selectOnPress false', async () => {
    const onAction = vi.fn()
    const onValueChange = vi.fn()
    const { container } = render(() =>
      group(
        { selectable: true, selectOnPress: false, onValueChange },
        () => FILTERS,
        () => ({
          onAction,
        }),
      ),
    )
    await settle()
    await click(q(container, 'tag-bug'))
    expect(onValueChange).not.toHaveBeenCalled()
    expect(onAction).toHaveBeenCalledTimes(1)
  })

  it('names the TagRemove "Remove" and its tag, and removes through onRemove with the reason', async () => {
    const onRemove = vi.fn()
    const { container } = render(() => group({ onRemove }))
    await settle()
    const remove = q(container, 'remove-bug')
    expect(remove.tagName).toBe('BUTTON')
    expect(remove.getAttribute('aria-label')).toBe('Remove')
    expect(remove.getAttribute('aria-labelledby')).toBe(
      `${remove.id} ${q(container, 'text-bug').id}`,
    )
    expect(remove.hasAttribute('aria-disabled')).toBe(false)
    await click(remove)
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(onRemove.mock.calls[0][0]).toEqual(['bug'])
    expect(onRemove.mock.calls[0][1].reason).toBe('chip-remove-press')
  })

  it('removes the focused tag with Backspace and reports the keyboard reason', async () => {
    const onRemove = vi.fn()
    const { container } = render(() => group({ onRemove }))
    await settle()
    const tag = q(container, 'tag-bug')
    tag.focus()
    await settle()
    await key(tag, 'Backspace')
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(onRemove.mock.calls[0][0]).toEqual(['bug'])
    expect(onRemove.mock.calls[0][1].reason).toBe('keyboard')
  })

  it('moves focus to the next tag once the app has removed one', async () => {
    const [values, setValues] = createSignal(FILTERS)
    const { container } = render(() =>
      group(
        {
          onRemove: (removed: string[]) => setValues(values().filter((v) => !removed.includes(v))),
        },
        values,
      ),
    )
    await settle()
    const tag = q(container, 'tag-bug')
    tag.focus()
    await settle()
    await key(tag, 'Backspace')
    expect(rows(container).map((row) => row.textContent)).toEqual(['openx', 'docsx'])
    expect(document.activeElement).toBe(q(container, 'tag-docs'))
  })

  it('leaves a TagRemove with nothing to remove focusable and aria-disabled', async () => {
    const { container } = render(() => group({}, () => FILTERS))
    await settle()
    const remove = q(container, 'remove-bug')
    expect(remove.getAttribute('aria-disabled')).toBe('true')
    expect(remove.hasAttribute('data-disabled')).toBe(true)
    expect(remove.hasAttribute('disabled')).toBe(false)
  })

  it('ignores a disabled tag: not selected, not removed, still focusable', async () => {
    const onRemove = vi.fn()
    const onValueChange = vi.fn()
    const { container } = render(() =>
      group(
        { selectable: true, onRemove, onValueChange },
        () => FILTERS,
        (value) => ({
          disabled: value === 'bug',
        }),
      ),
    )
    await settle()
    const tag = q(container, 'tag-bug')
    expect(tag.getAttribute('aria-disabled')).toBe('true')
    expect(tag.hasAttribute('data-disabled')).toBe(true)
    expect(tag.getAttribute('tabindex')).toBe('-1')
    await click(tag)
    expect(onValueChange).not.toHaveBeenCalled()
    expect(q(container, 'remove-bug').getAttribute('aria-disabled')).toBe('true')
    await click(q(container, 'remove-bug'))
    expect(onRemove).not.toHaveBeenCalled()
  })

  it('takes tags out of the tab order and ignores presses while the group is disabled', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => group({ selectable: true, disabled: true, onValueChange }))
    await settle()
    const root = q(container, 'root')
    expect(root.getAttribute('aria-disabled')).toBe('true')
    expect(root.hasAttribute('data-disabled')).toBe(true)
    expect(stops(container)).toEqual([null, null, null])
    await click(q(container, 'tag-bug'))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('removes a tag that is not removable with neither a key nor its TagRemove', async () => {
    const onRemove = vi.fn()
    const { container } = render(() =>
      group(
        { onRemove },
        () => FILTERS,
        (value) => ({ removable: value !== 'bug' }),
      ),
    )
    await settle()
    const tag = q(container, 'tag-bug')
    expect(tag.hasAttribute('data-removable')).toBe(false)
    expect(q(container, 'tag-open').hasAttribute('data-removable')).toBe(true)
    tag.focus()
    await settle()
    await key(tag, 'Backspace')
    await click(q(container, 'remove-bug'))
    expect(onRemove).not.toHaveBeenCalled()
  })

  it('takes the Remove name from labels, and renders a live status region after the Root', async () => {
    const { container } = render(() =>
      group({ onRemove: () => {}, labels: { remove: 'Supprimer' } }),
    )
    await settle()
    expect(q(container, 'remove-bug').getAttribute('aria-label')).toBe('Supprimer')
    const status = q(container, 'root').nextElementSibling as HTMLElement
    expect(status.tagName).toBe('DIV')
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
  })

  it('renders String(value) in a TagText without children and its children otherwise', async () => {
    const { container } = render(() => (
      <TagGroup.Root aria-label="Filters">
        <TagGroup.Tag value={7}>
          <TagGroup.TagContent>
            <TagGroup.TagText data-testid="number" />
          </TagGroup.TagContent>
        </TagGroup.Tag>
        <TagGroup.Tag value="x" label="Ex">
          <TagGroup.TagContent>
            <TagGroup.TagText data-testid="custom">
              <b>bold</b>
            </TagGroup.TagText>
          </TagGroup.TagContent>
        </TagGroup.Tag>
      </TagGroup.Root>
    ))
    await settle()
    expect(q(container, 'number').textContent).toBe('7')
    expect(q(container, 'custom').innerHTML).toBe('<b>bold</b>')
  })

  it('gives className, style, children and render a function of the part state', async () => {
    const { container } = render(() => (
      <TagGroup.Root
        data-testid="root"
        aria-label="Filters"
        selectable
        className={(state: { selectable: boolean }) => `root-${state.selectable}`}
        style={(state: { empty: boolean }) => ({ outline: state.empty ? 'none' : '1px solid' })}
      >
        <TagGroup.Tag
          data-testid="tag"
          value="a"
          className={(state: { selected: boolean }) => `tag-${state.selected}`}
          render={(props: Record<string, unknown>, state: { selected: boolean }) => (
            <section {...props} data-rendered={String(state.selected)} />
          )}
        >
          <TagGroup.TagContent>
            <TagGroup.TagText>
              {(state: { removable: boolean }) => `removable ${state.removable}`}
            </TagGroup.TagText>
          </TagGroup.TagContent>
        </TagGroup.Tag>
        <TagGroup.Empty class="empty-class" />
      </TagGroup.Root>
    ))
    await settle()
    expect(q(container, 'root').className).toBe('root-true')
    expect(q(container, 'root').style.outlineStyle).toBe('solid')
    const tag = q(container, 'tag')
    expect(tag.tagName).toBe('SECTION')
    expect(tag.getAttribute('role')).toBe('row')
    expect(tag.className).toBe('tag-false')
    expect(tag.getAttribute('data-rendered')).toBe('false')
    await click(tag)
    expect(tag.className).toBe('tag-true')
    expect(tag.textContent).toBe('removable true')
  })

  it('merges the author attributes and handlers, and calls refs with the elements', async () => {
    const onClick = vi.fn()
    const onKeyDown = vi.fn()
    let root: HTMLElement | undefined
    let tag: HTMLElement | undefined
    const { container } = render(() => (
      <TagGroup.Root
        data-testid="root"
        aria-label="Filters"
        ref={(element: HTMLElement) => (root = element)}
        onKeyDown={onKeyDown}
        data-extra="x"
      >
        <TagGroup.Tag
          value="a"
          id="my-tag"
          ref={(element: HTMLElement) => (tag = element)}
          onClick={onClick}
          aria-describedby="hint"
        >
          <TagGroup.TagContent>
            <TagGroup.TagText>a</TagGroup.TagText>
          </TagGroup.TagContent>
        </TagGroup.Tag>
      </TagGroup.Root>
    ))
    await settle()
    expect(root).toBe(q(container, 'root'))
    expect(root?.getAttribute('data-extra')).toBe('x')
    expect(tag?.id).toBe('my-tag')
    expect(tag?.getAttribute('aria-describedby')).toBe('hint')
    await click(tag!)
    expect(onClick).toHaveBeenCalledTimes(1)
    tag!.focus()
    await key(tag!, 'ArrowRight')
    expect(onKeyDown).toHaveBeenCalledTimes(1)
  })

  it('moves a tag with allowMove through the keyboard and reports it to onItemMove', async () => {
    const onItemMove = vi.fn()
    const { container } = render(() => group({ allowMove: true, onItemMove }))
    await settle()
    const first = q(container, 'tag-open')
    expect(first.getAttribute('draggable')).toBe('true')
    first.focus()
    await settle()
    await key(first, 'x', { ctrlKey: true })
    expect(q(container, 'root').hasAttribute('data-moving')).toBe(true)
    expect(first.hasAttribute('data-moving')).toBe(true)
    await key(first, 'ArrowRight')
    await key(q(container, 'tag-bug'), 'v', { ctrlKey: true })
    expect(onItemMove).toHaveBeenCalledTimes(1)
    expect(onItemMove.mock.calls[0][1].reason).toBe('keyboard')
    expect(q(container, 'root').hasAttribute('data-moving')).toBe(false)
  })

  it('warns once when a tag part is placed outside a Tag', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() => (
      <TagGroup.Root aria-label="Filters">
        <TagGroup.TagText>orphan</TagGroup.TagText>
      </TagGroup.Root>
    ))
    await settle()
    const warnings = warnSpy.mock.calls
      .map((call) => String(call[0]))
      .filter((text) => text.includes('<TagGroup.TagText> must be placed within <TagGroup.Tag>'))
    warnSpy.mockRestore()
    expect(warnings).toHaveLength(1)
  })

  it('warns when the Root has no accessible name, and not when it has one', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const named = render(() => <TagGroup.Root aria-label="Filters" />)
    await settle()
    const first = warnSpy.mock.calls.filter((call) =>
      String(call[0]).includes('no accessible name'),
    )
    named.unmount()
    reset()
    render(() => <TagGroup.Root />)
    await settle()
    const second = warnSpy.mock.calls.filter((call) =>
      String(call[0]).includes('no accessible name'),
    )
    warnSpy.mockRestore()
    expect(first).toHaveLength(0)
    expect(second).toHaveLength(1)
  })

  it('throws outside a Root, naming the parts that need one', () => {
    for (const part of [() => <TagGroup.Tag value="a" />, () => <TagGroup.Empty />]) {
      expect(message(part)).toBe(
        'Base UI: TagGroupRootContext is missing. TagGroup parts must be placed within <TagGroup.Root>.',
      )
    }
  })
})
