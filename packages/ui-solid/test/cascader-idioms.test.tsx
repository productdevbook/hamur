import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { reset } from '@hamur/ui-utils/warn'
import { vi } from 'vitest'
import { Cascader } from '../src/cascader'
import { Field } from '../src/field'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 10))
  flush()
}
const q = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const gone = async (id: string) => {
  for (let tries = 0; tries < 100 && q(id); tries += 1) {
    await new Promise((resolve) => setTimeout(resolve, 20))
    flush()
  }
}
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

const NAMES: Record<string, string> = {
  asia: 'Asia',
  japan: 'Japan',
  tokyo: 'Tokyo',
  osaka: 'Osaka',
  korea: 'Korea',
  europe: 'Europe',
  antarctica: 'Antarctica',
}
const CHILDREN: Record<string, readonly string[]> = {
  asia: ['japan', 'korea'],
  japan: ['tokyo', 'osaka'],
}
const DATA = {
  items: ['asia', 'europe', 'antarctica'],
  getItemChildren: (value: string) => CHILDREN[value],
  itemToStringLabel: (value: string) => NAMES[value] ?? value,
}

const columnId = (column: any) =>
  column.results ? 'results' : column.parent == null ? 'column-root' : `column-${column.parent}`

function Columns(props: Record<string, unknown> = {}) {
  return (
    <Cascader.Columns data-testid="columns" {...props}>
      {(column: any) => (
        <Cascader.Column column={column} data-testid={columnId(column)}>
          {(value: string) => (
            <Cascader.Item value={value} data-testid={`item-${value}`}>
              <Cascader.ItemIndicator data-testid={`indicator-${value}`}>on</Cascader.ItemIndicator>
              <Cascader.ItemText data-testid={`text-${value}`} />
              <Cascader.ItemIcon data-testid={`icon-${value}`} />
            </Cascader.Item>
          )}
        </Cascader.Column>
      )}
    </Cascader.Columns>
  )
}

function Location(props: Record<string, unknown> & { input?: boolean; label?: boolean }) {
  return (
    <Cascader.Root {...DATA} {...props}>
      {props.label === false ? null : <Cascader.Label data-testid="label">Location</Cascader.Label>}
      <Cascader.Trigger data-testid="trigger">
        <Cascader.Value data-testid="value" placeholder="Choose" />
        <Cascader.Icon data-testid="trigger-icon" />
      </Cascader.Trigger>
      <Cascader.Clear data-testid="clear" />
      <Cascader.Portal>
        <Cascader.Positioner data-testid="positioner">
          <Cascader.Popup data-testid="popup">
            {props.input ? <Cascader.Input data-testid="input" /> : null}
            <Columns />
            <Cascader.Empty data-testid="empty">No places</Cascader.Empty>
            <Cascader.Status data-testid="status">found</Cascader.Status>
          </Cascader.Popup>
        </Cascader.Positioner>
      </Cascader.Portal>
    </Cascader.Root>
  )
}

describe('Cascader idioms', () => {
  beforeEach(() => {
    reset()
  })

  it('renders a combobox Trigger named by the Label and the Value, controlling the tree while open', async () => {
    render(() => <Location />)
    await settle()
    const trigger = q('trigger')!
    expect(trigger.getAttribute('role')).toBe('combobox')
    expect(trigger.getAttribute('aria-haspopup')).toBe('tree')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.hasAttribute('aria-controls')).toBe(false)
    expect(trigger.getAttribute('aria-labelledby')).toContain(q('label')!.id)
    expect(q('value')!.textContent).toBe('Choose')
    expect(q('value')!.hasAttribute('data-placeholder')).toBe(true)
    expect(q('clear')).toBeNull()
    await click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(q('columns')!.getAttribute('role')).toBe('tree')
    expect(trigger.getAttribute('aria-controls')).toBe(q('columns')!.id)
    expect(q('column-root')!.getAttribute('role')).toBe('none')
    expect(q('item-asia')!.getAttribute('role')).toBe('treeitem')
    expect(q('item-asia')!.getAttribute('aria-expanded')).toBe('true')
    expect(q('item-europe')!.hasAttribute('aria-expanded')).toBe(false)
    expect(q('text-asia')!.textContent).toBe('Asia')
    expect(q('icon-antarctica')).toBeNull()
    expect(q('icon-asia')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('opens the path of the highlight, chooses a leaf and closes with the item-press reason', async () => {
    const onValueChange = vi.fn()
    const onOpenChange = vi.fn()
    render(() => <Location onValueChange={onValueChange} onOpenChange={onOpenChange} />)
    await settle()
    await click(q('trigger')!)
    expect(q('column-asia')).not.toBeNull()
    await click(q('item-asia')!)
    expect(q('item-asia')!.getAttribute('aria-expanded')).toBe('true')
    expect(q('column-asia')!.getAttribute('role')).toBe('group')
    expect(q('item-asia')!.getAttribute('aria-owns')).toBe(q('column-asia')!.id)
    expect(onValueChange).not.toHaveBeenCalled()
    await click(q('item-japan')!)
    expect(q('column-japan')).not.toBeNull()
    await click(q('item-tokyo')!)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('tokyo')
    expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
    expect(onValueChange.mock.calls[0][1].item).toBe('tokyo')
    expect(onOpenChange.mock.calls.at(-1)![0]).toBe(false)
    expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('item-press')
    await gone('popup')
    expect(q('popup')).toBeNull()
    expect(q('value')!.textContent).toBe('Asia / Japan / Tokyo')
    expect(q('value')!.hasAttribute('data-placeholder')).toBe(false)
    expect(q('clear')).not.toBeNull()
  })

  it('opens from the Trigger with ArrowDown and moves the highlight with the arrow keys', async () => {
    render(() => <Location />)
    await settle()
    q('trigger')!.focus()
    await key(q('trigger')!, 'ArrowDown')
    expect(q('popup')).not.toBeNull()
    await settle()
    expect(document.activeElement).toBe(q('item-asia'))
    await key(q('item-asia')!, 'ArrowRight')
    expect(q('column-asia')).not.toBeNull()
    expect(document.activeElement).toBe(q('item-japan'))
    await key(q('item-japan')!, 'ArrowLeft')
    expect(document.activeElement).toBe(q('item-asia'))
    await key(q('item-asia')!, 'ArrowDown')
    expect(document.activeElement).toBe(q('item-europe'))
  })

  it('follows controlled value, open and highlightedValue signals', async () => {
    const [value, setValue] = createSignal<string | null>('osaka')
    const [open, setOpen] = createSignal(false)
    render(() => <Location value={value()} open={open()} />)
    await settle()
    expect(q('value')!.textContent).toBe('Asia / Japan / Osaka')
    setOpen(true)
    await settle()
    expect(q('item-asia')!.getAttribute('aria-expanded')).toBe('true')
    expect(q('item-osaka')!.getAttribute('aria-selected')).toBe('true')
    setValue('europe')
    await settle()
    expect(q('value')!.textContent).toBe('Europe')
    expect(q('item-europe')!.getAttribute('aria-selected')).toBe('true')
    setValue(null)
    await settle()
    expect(q('value')!.textContent).toBe('Choose')
    setOpen(false)
    await settle()
    await gone('popup')
    expect(q('popup')).toBeNull()
  })

  it('keeps the popup open for multiple and submits one hidden input per value', async () => {
    const { container } = render(() => (
      <Location multiple name="places" defaultValue={['europe']} defaultOpen />
    ))
    await settle()
    expect(container.querySelectorAll('input[type="hidden"][name="places"]')).toHaveLength(1)
    await click(q('item-antarctica')!)
    expect(q('popup')).not.toBeNull()
    expect(q('value')!.textContent).toBe('Europe, Antarctica')
    expect(container.querySelectorAll('input[type="hidden"][name="places"]')).toHaveLength(2)
    expect(q('item-antarctica')!.getAttribute('aria-selected')).toBe('true')
  })

  it('empties the value with Clear and reports the clear-press reason', async () => {
    const onValueChange = vi.fn()
    render(() => <Location defaultValue="europe" onValueChange={onValueChange} />)
    await settle()
    expect(q('clear')!.getAttribute('aria-label')).toBe('Clear')
    await click(q('clear')!)
    expect(onValueChange.mock.calls[0][0]).toBeNull()
    expect(onValueChange.mock.calls[0][1].reason).toBe('clear-press')
    expect(q('value')!.textContent).toBe('Choose')
    await gone('clear')
    expect(q('clear')).toBeNull()
  })

  it('does not open while disabled and opens once it is enabled', async () => {
    const onOpenChange = vi.fn()
    const [disabled, setDisabled] = createSignal(true)
    render(() => <Location disabled={disabled()} onOpenChange={onOpenChange} />)
    await settle()
    expect(q('trigger')!.hasAttribute('disabled')).toBe(true)
    await click(q('trigger')!)
    await gone('popup')
    expect(q('popup')).toBeNull()
    expect(onOpenChange).not.toHaveBeenCalled()
    setDisabled(false)
    await settle()
    await click(q('trigger')!)
    expect(q('popup')).not.toBeNull()
  })

  it('searches with the Input, shows the results column and Escape clears the text', async () => {
    const onInputValueChange = vi.fn()
    render(() => <Location input defaultOpen onInputValueChange={onInputValueChange} />)
    await settle()
    const input = q('input') as HTMLInputElement
    expect(input.getAttribute('aria-autocomplete')).toBe('list')
    expect(input.getAttribute('aria-controls')).toBe(q('columns')!.id)
    expect(q('item-asia')!.hasAttribute('tabindex')).toBe(false)
    input.value = 'tok'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await settle()
    expect(onInputValueChange.mock.calls[0][0]).toBe('tok')
    expect(onInputValueChange.mock.calls[0][1].reason).toBe('input-change')
    expect(q('columns')!.hasAttribute('data-filtering')).toBe(true)
    expect(q('results')!.hasAttribute('data-results')).toBe(true)
    expect(q('text-tokyo')!.textContent).toBe('Asia / Japan / Tokyo')
    await key(input, 'Escape')
    expect(input.value).toBe('')
    expect(onInputValueChange.mock.calls.at(-1)![1].reason).toBe('input-clear')
    expect(q('results')).toBeNull()
  })

  it('shows Empty when the first column has no items', async () => {
    render(() => <Location items={[]} defaultOpen />)
    await settle()
    expect(q('empty')).not.toBeNull()
    expect(q('columns')!.hasAttribute('data-empty')).toBe(true)
  })

  it('renders the columns inline without a Trigger, named by the Field label', async () => {
    render(() => (
      <Field.Root name="place">
        <Field.Label data-testid="field-label">Place</Field.Label>
        <Cascader.Root {...DATA}>
          <Columns />
        </Cascader.Root>
      </Field.Root>
    ))
    await settle()
    expect(q('columns')!.getAttribute('aria-labelledby')).toBe(q('field-label')!.id)
    expect(q('item-asia')!.getAttribute('tabindex')).toBe('0')
    await click(q('item-asia')!)
    expect(q('column-asia')).not.toBeNull()
  })

  it('gives className, style, children and render a function of the part state', async () => {
    render(() => (
      <Cascader.Root {...DATA} defaultOpen>
        <Cascader.Trigger
          data-testid="trigger"
          className={(state: { open: boolean }) => `trigger-${state.open}`}
        >
          <Cascader.Value
            data-testid="value"
            className={(state: { placeholder: boolean }) => `value-${state.placeholder}`}
            style={(state: { placeholder: boolean }) => ({
              opacity: state.placeholder ? '0.5' : '1',
            })}
          >
            {(value: unknown, paths: unknown[][]) => `chosen ${String(value)} ${paths.length}`}
          </Cascader.Value>
          <Cascader.Icon
            data-testid="icon"
            render={(props: Record<string, unknown>, state: { open: boolean }) => (
              <i {...props} data-rendered={String(state.open)} />
            )}
          />
        </Cascader.Trigger>
        <Cascader.Portal>
          <Cascader.Positioner>
            <Cascader.Popup>
              <Cascader.Columns>
                {(column: any) => (
                  <Cascader.Column column={column}>
                    {(value: string) => (
                      <Cascader.Item
                        value={value}
                        data-testid={`item-${value}`}
                        className={(state: { selected: boolean }) => `item-${state.selected}`}
                      >
                        <Cascader.ItemText />
                      </Cascader.Item>
                    )}
                  </Cascader.Column>
                )}
              </Cascader.Columns>
            </Cascader.Popup>
          </Cascader.Positioner>
        </Cascader.Portal>
      </Cascader.Root>
    ))
    await settle()
    expect(q('trigger')!.className).toBe('trigger-true')
    expect(q('value')!.className).toBe('value-true')
    expect(q('value')!.style.opacity).toBe('0.5')
    expect(q('value')!.textContent).toBe('chosen null 0')
    expect(q('icon')!.tagName).toBe('I')
    expect(q('icon')!.getAttribute('data-rendered')).toBe('true')
    expect(q('item-europe')!.className).toBe('item-false')
    await click(q('item-europe')!)
    expect(q('trigger')!.className).toBe('trigger-false')
  })

  it('merges the author attributes and handlers and calls refs with the elements', async () => {
    const onClick = vi.fn()
    const onKeyDown = vi.fn()
    let trigger: HTMLElement | undefined
    let columns: HTMLElement | undefined
    let item: HTMLElement | undefined
    render(() => (
      <Cascader.Root {...DATA} defaultOpen>
        <Cascader.Trigger
          data-testid="trigger"
          ref={(element: HTMLElement) => (trigger = element)}
          onClick={onClick}
          aria-describedby="hint"
          data-extra="x"
        />
        <Cascader.Portal>
          <Cascader.Positioner>
            <Cascader.Popup onKeyDown={onKeyDown}>
              <Cascader.Columns id="my-columns" ref={(element: HTMLElement) => (columns = element)}>
                {(column: any) => (
                  <Cascader.Column column={column}>
                    {(value: string) => (
                      <Cascader.Item
                        value={value}
                        id={`my-${value}`}
                        data-testid={`item-${value}`}
                        ref={(element: HTMLElement) => {
                          if (value === 'europe') item = element
                        }}
                      >
                        <Cascader.ItemText />
                      </Cascader.Item>
                    )}
                  </Cascader.Column>
                )}
              </Cascader.Columns>
            </Cascader.Popup>
          </Cascader.Positioner>
        </Cascader.Portal>
      </Cascader.Root>
    ))
    await settle()
    expect(trigger).toBe(q('trigger'))
    expect(trigger?.getAttribute('data-extra')).toBe('x')
    expect(trigger?.getAttribute('aria-describedby')).toContain('hint')
    expect(columns?.id).toBe('my-columns')
    expect(q('trigger')!.getAttribute('aria-controls')).toBe('my-columns')
    expect(item).toBe(q('item-europe'))
    expect(item?.id).toBe('my-europe')
    await key(item!, 'ArrowDown')
    expect(onKeyDown).toHaveBeenCalledTimes(1)
    await click(q('trigger')!)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('starts the highlight over from the Up key at the last item', async () => {
    render(() => <Location />)
    await settle()
    q('trigger')!.focus()
    await key(q('trigger')!, 'ArrowUp')
    await settle()
    expect(document.activeElement).toBe(q('item-antarctica'))
  })

  it('warns and renders nothing for a part outside a Root', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { container, unmount } = render(() => <Cascader.Trigger data-testid="trigger" />)
    flush()
    expect(container.querySelector('[data-testid="trigger"]')).toBeNull()
    const logged = [...warn.mock.calls, ...error.mock.calls].flat().join('\n')
    expect(logged).toContain('Trigger')
    unmount()
    warn.mockRestore()
    error.mockRestore()
  })
})
