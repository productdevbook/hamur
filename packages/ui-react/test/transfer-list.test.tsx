import * as React from 'react'
import { act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reset } from '@hamur/ui-utils/warn'
import { Field } from '../src/field'
import { Listbox } from '../src/listbox'
import { TransferList } from '../src/transfer-list'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

const ITEMS = [
  'Leather seats',
  'Front seat warmers',
  'Rear bike rack',
  'Rear seat warmers',
  'Sunroof',
  'Tow hitch',
]

let warnSpy: ReturnType<typeof vi.spyOn>
let errorSpy: ReturnType<typeof vi.spyOn>
let cleanup: (() => void) | undefined

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  cleanup?.()
  cleanup = undefined
  warnSpy.mockRestore()
  errorSpy.mockRestore()
  vi.useRealTimers()
  reset()
})

async function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(element))
  cleanup = () => {
    act(() => root.unmount())
    container.remove()
  }
  return { container, root }
}

function Basic(
  props: Partial<TransferList.Root.Props<string>> & {
    filters?: boolean
    sourceList?: Partial<TransferList.List.Props<string>>
  },
) {
  const { filters, sourceList, ...rootProps } = props
  return (
    <Field.Root name="upgrades">
      <Field.Label nativeLabel={false} render={<div />}>
        Upgrades
      </Field.Label>
      <TransferList.Root items={ITEMS} {...rootProps}>
        <TransferList.Source>
          <TransferList.Label>Available</TransferList.Label>
          {filters ? <TransferList.Filter aria-label="Filter available" /> : null}
          <TransferList.List {...sourceList}>
            {(item: string) => (
              <TransferList.Item key={item} value={item}>
                {item}
              </TransferList.Item>
            )}
          </TransferList.List>
          <TransferList.Empty>No items available</TransferList.Empty>
        </TransferList.Source>
        <TransferList.Action action="moveToTarget">Add</TransferList.Action>
        <TransferList.Action action="moveToSource">Remove</TransferList.Action>
        <TransferList.Action action="moveAllToTarget">
          <span aria-hidden>»</span>
        </TransferList.Action>
        <TransferList.Action action="moveUp">Up</TransferList.Action>
        <TransferList.Action action="moveDown">Down</TransferList.Action>
        <TransferList.Target>
          <TransferList.Label>Chosen</TransferList.Label>
          {filters ? <TransferList.Filter aria-label="Filter chosen" /> : null}
          <TransferList.List>
            {(item: string) => (
              <TransferList.Item key={item} value={item}>
                {item}
              </TransferList.Item>
            )}
          </TransferList.List>
          <TransferList.Empty>No items chosen</TransferList.Empty>
        </TransferList.Target>
      </TransferList.Root>
    </Field.Root>
  )
}

function options(list: HTMLElement) {
  return Array.from(list.querySelectorAll<HTMLElement>('[role="option"]'))
}

function texts(list: HTMLElement) {
  return options(list).map((option) => option.textContent)
}

function parts(container: Element) {
  const group = container.querySelector('[role="group"]') as HTMLElement
  const [source, target] = Array.from(container.querySelectorAll<HTMLElement>('[role="listbox"]'))
  const action = (name: string) =>
    container.querySelector<HTMLButtonElement>(`[data-action="${name}"]`)!
  const status = container.querySelector<HTMLElement>('[role="status"]')!
  return { group, source, target, action, status }
}

function messages() {
  return warnSpy.mock.calls.map((call) => String(call[0]))
}

async function key(element: Element, keyName: string, init: KeyboardEventInit = {}) {
  let event!: KeyboardEvent
  await act(async () => {
    event = new KeyboardEvent('keydown', { key: keyName, bubbles: true, cancelable: true, ...init })
    element.dispatchEvent(event)
  })
  return event
}

async function click(element: Element, init: MouseEventInit = {}) {
  await act(async () => {
    element.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, ...init }),
    )
  })
}

async function focus(element: HTMLElement) {
  await act(async () => element.focus())
}

describe('TransferList (react-next)', () => {
  it('renders a named group of two named multi-select listboxes, the actions and the status', async () => {
    const { container } = await render(<Basic />)
    const { group, source, target, action, status } = parts(container)
    expect(document.getElementById(group.getAttribute('aria-labelledby')!)?.textContent).toBe(
      'Upgrades',
    )
    expect(document.getElementById(source.getAttribute('aria-labelledby')!)?.textContent).toBe(
      'Available',
    )
    expect(document.getElementById(target.getAttribute('aria-labelledby')!)?.textContent).toBe(
      'Chosen',
    )
    expect(source.getAttribute('aria-multiselectable')).toBe('true')
    expect(
      options(source).every((option) => option.getAttribute('aria-selected') === 'false'),
    ).toBe(true)
    expect(action('moveToTarget').getAttribute('type')).toBe('button')
    expect(action('moveToTarget').getAttribute('aria-disabled')).toBe('true')
    expect(action('moveToTarget').getAttribute('aria-keyshortcuts')).toBe('Enter')
    expect(action('moveToSource').getAttribute('aria-keyshortcuts')).toBe('Enter Delete Backspace')
    expect(action('moveAllToTarget').hasAttribute('aria-keyshortcuts')).toBe(false)
    expect(action('moveAllToTarget').getAttribute('aria-label')).toBe('Move all to Chosen')
    expect(action('moveToTarget').hasAttribute('aria-label')).toBe(false)
    expect(target.getAttribute('tabindex')).toBe('0')
    expect(target.hasAttribute('data-empty')).toBe(true)
    const empty = document.getElementById(target.getAttribute('aria-describedby')!)!
    expect(empty.textContent).toBe('No items chosen')
    expect(empty.hasAttribute('role')).toBe(false)
    expect(empty.getAttribute('data-side')).toBe('target')
    expect(group.lastElementChild).toBe(status)
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.textContent).toBe('')
    expect(source.getAttribute('data-side')).toBe('source')
    expect(source.closest('[data-side="source"]:not([role])')).not.toBeNull()
    expect(messages()).toEqual([])
  })

  it('moves the selection on Enter, focuses the next item and announces after the focus move', async () => {
    const onValueChange = vi.fn()
    const { container } = await render(<Basic onValueChange={onValueChange} />)
    const { source, target, status } = parts(container)
    await click(options(source)[0])
    await click(options(source)[2])
    expect(options(source)[0].getAttribute('aria-selected')).toBe('true')
    await focus(options(source)[2])
    const event = await key(options(source)[2], 'Enter')
    expect(event.defaultPrevented).toBe(true)
    expect(texts(target)).toEqual(['Leather seats', 'Rear bike rack'])
    expect(texts(source)).toEqual([
      'Front seat warmers',
      'Rear seat warmers',
      'Sunroof',
      'Tow hitch',
    ])
    expect(onValueChange).toHaveBeenCalledTimes(1)
    const details = onValueChange.mock.calls[0][1]
    expect(details).toMatchObject({
      reason: 'keyboard',
      action: 'moveToTarget',
      items: ['Leather seats', 'Rear bike rack'],
      from: 'source',
      to: 'target',
    })
    expect(document.activeElement?.textContent).toBe('Rear seat warmers')
    expect(status.textContent).toBe('2 items moved to Chosen')
    expect(
      options(target).every((option) => option.getAttribute('aria-selected') === 'false'),
    ).toBe(true)
  })

  it('moves the focused item when nothing is selected, and back with Delete', async () => {
    const { container } = await render(<Basic />)
    const { source, target, status } = parts(container)
    await focus(options(source)[4])
    await key(options(source)[4], 'Enter')
    expect(texts(target)).toEqual(['Sunroof'])
    expect(status.textContent).toBe('Sunroof moved to Chosen')
    expect(document.activeElement?.textContent).toBe('Tow hitch')
    await focus(options(target)[0])
    const deleteEvent = await key(options(target)[0], 'Delete')
    expect(deleteEvent.defaultPrevented).toBe(true)
    expect(texts(source)).toEqual(ITEMS)
    expect(document.activeElement).toBe(target)
    expect(status.textContent).toBe('Sunroof moved to Available')
  })

  it('does not handle Delete in the available list', async () => {
    const { container } = await render(<Basic />)
    const { source } = parts(container)
    await focus(options(source)[0])
    const event = await key(options(source)[0], 'Delete')
    expect(event.defaultPrevented).toBe(false)
    expect(texts(source)).toEqual(ITEMS)
  })

  it('moves the selection with an Action, keeps focus on it and disables it', async () => {
    const { container } = await render(<Basic />)
    const { source, target, action } = parts(container)
    await click(options(source)[1])
    expect(action('moveToTarget').getAttribute('aria-disabled')).not.toBe('true')
    await focus(action('moveToTarget'))
    await click(action('moveToTarget'))
    expect(texts(target)).toEqual(['Front seat warmers'])
    expect(document.activeElement).toBe(action('moveToTarget'))
    expect(action('moveToTarget').getAttribute('aria-disabled')).toBe('true')
    await click(action('moveToTarget'))
    expect(texts(target)).toEqual(['Front seat warmers'])
  })

  it('moves every enabled item with moveAllToTarget and keeps a disabled one', async () => {
    const { container } = await render(
      <Basic isItemDisabled={(item) => item === 'Front seat warmers'} />,
    )
    const { source, target, action } = parts(container)
    await click(action('moveAllToTarget'))
    expect(texts(source)).toEqual(['Front seat warmers'])
    expect(texts(target)).toHaveLength(5)
  })

  it('moves a double-clicked item alone and restores the selection without it', async () => {
    const onValueChange = vi.fn()
    const { container } = await render(<Basic onValueChange={onValueChange} />)
    const { source, target } = parts(container)
    await click(options(source)[0])
    const sunroof = options(source)[4]
    await click(sunroof, { detail: 1 })
    await click(sunroof, { detail: 2 })
    await act(async () => {
      sunroof.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, detail: 2 }))
    })
    expect(texts(target)).toEqual(['Sunroof'])
    expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    expect(options(source)[0].getAttribute('aria-selected')).toBe('true')
  })

  it('reorders with Alt+ArrowDown when reorderable and keeps focus on the item', async () => {
    const { container } = await render(
      <Basic reorderable defaultValue={['Rear bike rack', 'Sunroof']} />,
    )
    const { target, status, action } = parts(container)
    await focus(options(target)[0])
    const event = await key(options(target)[0], 'ArrowDown', { altKey: true })
    expect(event.defaultPrevented).toBe(true)
    expect(texts(target)).toEqual(['Sunroof', 'Rear bike rack'])
    expect(document.activeElement?.textContent).toBe('Rear bike rack')
    expect(status.textContent).toBe('Rear bike rack moved to position 2 of 2')
    expect(action('moveUp').getAttribute('aria-keyshortcuts')).toBe('Alt+ArrowUp')
    const edge = await key(document.activeElement!, 'ArrowDown', { altKey: true })
    expect(edge.defaultPrevented).toBe(true)
    expect(texts(target)).toEqual(['Sunroof', 'Rear bike rack'])
  })

  it('does not handle Alt+ArrowDown without reorderable', async () => {
    const { container } = await render(<Basic defaultValue={['Rear bike rack', 'Sunroof']} />)
    const { target } = parts(container)
    await focus(options(target)[0])
    const event = await key(options(target)[0], 'ArrowDown', { altKey: true })
    expect(event.defaultPrevented).toBe(false)
    expect(texts(target)).toEqual(['Rear bike rack', 'Sunroof'])
  })

  it('filters the list, drops hidden items from the selection and announces the count', async () => {
    const onSelectionChange = vi.fn()
    const { container } = await render(<Basic filters sourceList={{ onSelectionChange }} />)
    const { source, status } = parts(container)
    await click(options(source)[0])
    const filter = container.querySelector<HTMLInputElement>('[aria-label="Filter available"]')!
    expect(filter.type).toBe('search')
    expect(filter.getAttribute('aria-controls')).toBe(source.id)
    await focus(filter)
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      setter.call(filter, 'REAR')
      filter.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(texts(source)).toEqual(['Rear bike rack', 'Rear seat warmers'])
    expect(source.hasAttribute('data-filtered')).toBe(true)
    expect(onSelectionChange).toHaveBeenLastCalledWith(
      [],
      expect.objectContaining({ reason: 'none' }),
    )
    expect(status.textContent).toBe('')
    await act(async () => {
      vi.advanceTimersByTime(500)
    })
    expect(status.textContent).toBe('2 items shown')
    const down = await key(filter, 'ArrowDown')
    expect(down.defaultPrevented).toBe(true)
    expect(document.activeElement?.textContent).toBe('Rear bike rack')
    await focus(filter)
    const escape = await key(filter, 'Escape')
    expect(escape.defaultPrevented).toBe(true)
    expect(texts(source)).toEqual(ITEMS)
    expect(options(source)[0].getAttribute('aria-selected')).toBe('false')
  })

  it('submits one entry per chosen item in order and resets to the default value', async () => {
    const onValueChange = vi.fn()
    const { container } = await render(
      <form>
        <Basic defaultValue={['Rear bike rack', 'Sunroof']} onValueChange={onValueChange} />
      </form>,
    )
    const form = container.querySelector('form')!
    expect(new FormData(form).getAll('upgrades')).toEqual(['Rear bike rack', 'Sunroof'])
    const { target } = parts(container)
    await focus(options(target)[0])
    await key(options(target)[0], 'Backspace')
    expect(new FormData(form).getAll('upgrades')).toEqual(['Sunroof'])
    await act(async () => {
      form.reset()
      vi.advanceTimersByTime(0)
    })
    expect(new FormData(form).getAll('upgrades')).toEqual(['Rear bike rack', 'Sunroof'])
    expect(onValueChange).toHaveBeenLastCalledWith(
      ['Rear bike rack', 'Sunroof'],
      expect.objectContaining({ reason: 'none' }),
    )
  })

  it('keeps the value, the selection and focus when the change is canceled', async () => {
    const { container } = await render(
      <Basic onValueChange={(_value, details) => details.cancel()} />,
    )
    const { source, target, status } = parts(container)
    await click(options(source)[0])
    await focus(options(source)[0])
    await key(options(source)[0], 'Enter')
    expect(texts(target)).toEqual([])
    expect(options(source)[0].getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(options(source)[0])
    expect(status.textContent).toBe('')
  })

  it('moves with actionsRef and reports whether the action applied', async () => {
    const actionsRef = React.createRef<TransferList.Root.Actions>()
    const { container } = await render(<Basic actionsRef={actionsRef} />)
    const { target, status } = parts(container)
    let result = true
    await act(async () => {
      result = actionsRef.current!.move('moveToTarget')
    })
    expect(result).toBe(false)
    await act(async () => {
      result = actionsRef.current!.move('moveAllToTarget')
    })
    expect(result).toBe(true)
    expect(texts(target)).toHaveLength(6)
    expect(status.textContent).toBe('6 items moved to Chosen')
  })

  it('renders both lists, the empty chosen list and the actions on the server and hydrates', async () => {
    const html = renderToString(<Basic />)
    expect(html).toContain('No items chosen')
    expect(html).toContain('aria-keyshortcuts="Enter"')
    expect(html).not.toContain('name="upgrades"')
    const container = document.createElement('div')
    container.innerHTML = html
    const target = container.querySelectorAll('[role="listbox"]')[1]
    expect(target.getAttribute('tabindex')).toBe('0')
    expect(target.hasAttribute('data-empty')).toBe(true)
    expect(target.getAttribute('aria-describedby')).toBe(
      Array.from(container.querySelectorAll('[id]')).find(
        (element) => element.textContent === 'No items chosen',
      )?.id,
    )
    document.body.append(container)
    let root: ReturnType<typeof hydrateRoot> | undefined
    await act(async () => {
      root = hydrateRoot(container, <Basic />)
    })
    cleanup = () => {
      act(() => root!.unmount())
      container.remove()
    }
    expect(errorSpy).not.toHaveBeenCalled()
  })

  it('renders only the matching items on the server for a default query', () => {
    const html = renderToString(
      <TransferList.Root items={ITEMS} aria-label="Upgrades">
        <TransferList.Source>
          <TransferList.Label>Available</TransferList.Label>
          <TransferList.Filter aria-label="Filter" defaultValue="rear" />
          <TransferList.List>
            {(item: string) => (
              <TransferList.Item key={item} value={item}>
                {item}
              </TransferList.Item>
            )}
          </TransferList.List>
        </TransferList.Source>
      </TransferList.Root>,
    )
    expect(html).toContain('Rear bike rack')
    expect(html).not.toContain('Sunroof')
  })

  it('warns for a group without a name, a missing Action and a List without a Label', async () => {
    await render(
      <TransferList.Root items={ITEMS}>
        <TransferList.Source>
          <TransferList.List>
            {(item: string) => (
              <TransferList.Item key={item} value={item}>
                {item}
              </TransferList.Item>
            )}
          </TransferList.List>
        </TransferList.Source>
      </TransferList.Root>,
    )
    await act(async () => {
      vi.advanceTimersByTime(0)
    })
    const all = messages().join('\n')
    expect(all).toContain('the group has no accessible name')
    expect(all).toContain('has no TransferList.Action')
    expect(all).toContain('A Listbox has no accessible name')
  })

  it('leaves Listbox alone when an earlier handler prevented the key', async () => {
    const onValueChange = vi.fn()
    const { container } = await render(
      <Listbox.Root
        aria-label="Fruits"
        multiple
        onValueChange={onValueChange}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
          }
        }}
      >
        <Listbox.Item value="a">A</Listbox.Item>
      </Listbox.Root>,
    )
    const option = container.querySelector<HTMLElement>('[role="option"]')!
    await focus(option)
    await key(option, 'Enter')
    expect(onValueChange).not.toHaveBeenCalled()
  })
})
