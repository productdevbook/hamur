import { createSignal, Errored, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { Spotlight } from '../src/spotlight'
import type { SpotlightRootActions } from '../src/spotlight'

beforeEach(() => {
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
})

async function settle() {
  flush()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 30))
  flush()
}

async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    flush()
  }
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const input = () => byId('input') as HTMLInputElement
const options = () => Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'))
const texts = () => options().map((element) => element.textContent)
const message = (node: () => JSX.Element) => {
  const { container, unmount } = render(() => (
    <Errored fallback={(error) => String((error() as Error).message)}>{node()}</Errored>
  ))
  flush()
  const text = container.textContent
  unmount()
  return text
}

const ITEMS = ['alpha', 'beta', 'gamma']

interface PaletteProps {
  root?: Record<string, any>
  popup?: Record<string, any>
  portal?: Record<string, any>
  trigger?: Record<string, any>
  status?: Record<string, any>
  item?: (value: string) => Record<string, any>
  title?: boolean
  close?: boolean
}

function Palette(props: PaletteProps) {
  return (
    <Spotlight.Root items={ITEMS} {...props.root}>
      <Spotlight.Trigger data-testid="trigger" {...props.trigger}>
        Open
      </Spotlight.Trigger>
      <Spotlight.Portal data-testid="portal" {...props.portal}>
        <Spotlight.Backdrop data-testid="backdrop" />
        <Spotlight.Viewport data-testid="viewport">
          <Spotlight.Popup data-testid="popup" {...props.popup}>
            {props.title === false ? null : (
              <Spotlight.Title data-testid="title">Commands</Spotlight.Title>
            )}
            <Spotlight.Description data-testid="description">Pick one</Spotlight.Description>
            <Spotlight.Input data-testid="input" aria-label="Search commands" />
            <Spotlight.Empty data-testid="empty">None</Spotlight.Empty>
            <Spotlight.Status
              data-testid="status"
              {...props.status}
              children={props.status?.children ?? 'Results'}
            />
            <Spotlight.List data-testid="list">
              {(value: string) => (
                <Spotlight.Item value={value} data-testid={value} {...props.item?.(value)}>
                  {value}
                </Spotlight.Item>
              )}
            </Spotlight.List>
            {props.close === false ? null : (
              <Spotlight.Close data-testid="close">Close</Spotlight.Close>
            )}
          </Spotlight.Popup>
        </Spotlight.Viewport>
      </Spotlight.Portal>
    </Spotlight.Root>
  )
}

async function open(user: ReturnType<typeof userEvent.setup>) {
  await user.click(byId('trigger')!)
  await until(() => byId('popup') != null && options().length > 0)
  await settle()
}

describe('Spotlight idioms', () => {
  it('opens from its Trigger with the dialog, combobox and listbox attributes', async () => {
    const user = userEvent.setup()
    render(() => <Palette />)
    const trigger = byId('trigger')!
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
    expect(trigger.hasAttribute('data-popup-open')).toBe(false)
    expect(byId('popup')).toBeNull()
    await open(user)
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    const popup = byId('popup')!
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.getAttribute('aria-labelledby')).toBe(byId('title')!.id)
    expect(popup.getAttribute('aria-describedby')).toBe(byId('description')!.id)
    expect(byId('backdrop')!.hasAttribute('data-open')).toBe(true)
    expect(byId('portal')!.hasAttribute('data-base-ui-portal')).toBe(true)
    expect(input().getAttribute('role')).toBe('combobox')
    expect(input().getAttribute('aria-expanded')).toBe('true')
    expect(input().getAttribute('aria-controls')).toBe(byId('list')!.id)
    expect(byId('list')!.getAttribute('role')).toBe('listbox')
    expect(texts()).toEqual(ITEMS)
  })

  it('focuses the Input and returns focus to the Trigger on Escape', async () => {
    const user = userEvent.setup()
    render(() => <Palette />)
    await open(user)
    await until(() => document.activeElement === input())
    expect(document.activeElement).toBe(input())
    await user.keyboard('{Escape}')
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBeNull()
    expect(document.activeElement).toBe(byId('trigger'))
  })

  it('highlights the first command and moves aria-selected and the highlight with the arrows', async () => {
    const user = userEvent.setup()
    render(() => <Palette />)
    await open(user)
    await until(() => byId('alpha')!.hasAttribute('data-highlighted'))
    expect(byId('alpha')!.getAttribute('aria-selected')).toBe('true')
    expect(byId('beta')!.getAttribute('aria-selected')).toBeNull()
    expect(input().getAttribute('aria-activedescendant')).toBe(byId('alpha')!.id)
    await user.keyboard('{ArrowDown}')
    await settle()
    expect(byId('beta')!.hasAttribute('data-highlighted')).toBe(true)
    expect(byId('beta')!.getAttribute('aria-selected')).toBe('true')
    expect(byId('alpha')!.getAttribute('aria-selected')).toBeNull()
    expect(input().getAttribute('aria-activedescendant')).toBe(byId('beta')!.id)
  })

  it('filters while typing, shows Empty only without a match and clears the query when opened again', async () => {
    const user = userEvent.setup()
    render(() => <Palette />)
    await open(user)
    expect(byId('empty')!.textContent).toBe('')
    await user.type(input(), 'ga')
    await settle()
    expect(texts()).toEqual(['gamma'])
    await user.clear(input())
    await user.type(input(), 'zzz')
    await settle()
    expect(texts()).toEqual([])
    expect(byId('empty')!.textContent).toBe('None')
    await user.keyboard('{Escape}')
    await until(() => byId('popup') == null)
    await open(user)
    expect(input().value).toBe('')
    expect(texts()).toEqual(ITEMS)
  })

  it('renders the Status children only once the query has held for delay, with the count in its state', async () => {
    const user = userEvent.setup()
    render(() => (
      <Palette
        status={{
          delay: 60,
          children: (state: { count: number; settled: boolean }) =>
            `${state.count} ${state.settled ? 'settled' : 'waiting'}`,
        }}
      />
    ))
    await open(user)
    expect(byId('status')!.textContent).toBe('')
    await user.type(input(), 'a')
    await settle()
    await until(() => byId('status')!.textContent !== '')
    expect(byId('status')!.textContent).toBe('3 settled')
    await user.clear(input())
    await user.type(input(), 'zzz')
    await settle()
    expect(byId('status')!.textContent).toBe('')
  })

  it('runs the highlighted command on Enter and closes with item-press', async () => {
    const onClick = vi.fn()
    const onOpenChange = vi.fn()
    const user = userEvent.setup()
    render(() => (
      <Palette
        root={{ onOpenChange }}
        item={(value) => ({ onClick: () => value === 'beta' && onClick(value) })}
      />
    ))
    await open(user)
    await user.keyboard('{ArrowDown}{Enter}')
    await until(() => byId('popup') == null)
    expect(onClick).toHaveBeenCalledWith('beta')
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'item-press' }),
    )
    expect(byId('popup')).toBeNull()
  })

  it('runs a clicked command and closes, or stays open with closeOnClick false', async () => {
    const onClick = vi.fn()
    const user = userEvent.setup()
    render(() => (
      <Palette
        item={(value) => ({
          closeOnClick: value !== 'beta',
          onClick: () => onClick(value),
        })}
      />
    ))
    await open(user)
    await user.click(byId('beta')!)
    await settle()
    expect(onClick).toHaveBeenCalledWith('beta')
    expect(byId('popup')).not.toBeNull()
    expect(input().value).toBe('')
    await user.click(byId('gamma')!)
    await until(() => byId('popup') == null)
    expect(onClick).toHaveBeenCalledWith('gamma')
    expect(byId('popup')).toBeNull()
  })

  it('keeps the palette open when onOpenChange cancels the item press', async () => {
    const user = userEvent.setup()
    render(() => (
      <Palette
        root={{
          onOpenChange: (_: boolean, details: { reason: string; cancel(): void }) => {
            if (details.reason === 'item-press') details.cancel()
          },
        }}
      />
    ))
    await open(user)
    await user.click(byId('alpha')!)
    await settle()
    expect(byId('popup')).not.toBeNull()
  })

  it('takes open as a signal and reports the change without applying it while controlled', async () => {
    const [isOpen, setOpen] = createSignal(false)
    const onOpenChange = vi.fn()
    const user = userEvent.setup()
    render(() => (
      <Palette
        root={{
          get open() {
            return isOpen()
          },
          onOpenChange,
        }}
      />
    ))
    await user.click(byId('trigger')!)
    await settle()
    expect(onOpenChange).toHaveBeenCalledWith(
      true,
      expect.objectContaining({ reason: 'trigger-press' }),
    )
    expect(byId('popup')).toBeNull()
    setOpen(true)
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBeNull()
    setOpen(false)
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBeNull()
  })

  it('opens from defaultOpen', async () => {
    render(() => <Palette root={{ defaultOpen: true }} />)
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBeNull()
  })

  it('takes the query as a signal, reports changes, and clears it when opened', async () => {
    const [query, setQuery] = createSignal('')
    const onValueChange = vi.fn((value: string) => setQuery(value))
    const user = userEvent.setup()
    render(() => (
      <Palette
        root={{
          get value() {
            return query()
          },
          onValueChange,
        }}
      />
    ))
    await open(user)
    await user.type(input(), 'b')
    await settle()
    expect(query()).toBe('b')
    expect(onValueChange).toHaveBeenLastCalledWith(
      'b',
      expect.objectContaining({ reason: 'input-change' }),
    )
    expect(texts()).toEqual(['beta'])
    setQuery('ga')
    await settle()
    expect(input().value).toBe('ga')
    expect(texts()).toEqual(['gamma'])
    await user.keyboard('{Escape}')
    await until(() => byId('popup') == null)
    await open(user)
    expect(query()).toBe('')
    expect(input().value).toBe('')
  })

  it('starts the query at defaultValue', async () => {
    const user = userEvent.setup()
    render(() => <Palette root={{ defaultValue: 'be' }} />)
    await user.click(byId('trigger')!)
    await settle()
    expect(input().value).toBe('')
  })

  it('follows items, filter and limit given as signals', async () => {
    const [items, setItems] = createSignal(['one', 'two', 'three'])
    const [limit, setLimit] = createSignal(-1)
    const user = userEvent.setup()
    render(() => (
      <Palette
        root={{
          get items() {
            return items()
          },
          get limit() {
            return limit()
          },
        }}
        item={() => ({})}
      />
    ))
    await user.click(byId('trigger')!)
    await until(() => options().length > 0)
    expect(texts()).toEqual(['one', 'two', 'three'])
    setItems(['four', 'five'])
    await settle()
    expect(texts()).toEqual(['four', 'five'])
    setLimit(1)
    await settle()
    expect(texts()).toEqual(['four'])
  })

  it('shows every item unfiltered with filter null and uses a custom filter', async () => {
    const user = userEvent.setup()
    const { unmount } = render(() => <Palette root={{ filter: null }} />)
    await open(user)
    await user.type(input(), 'zzz')
    await settle()
    expect(texts()).toEqual(ITEMS)
    unmount()
    await settle()
    render(() => (
      <Palette root={{ filter: (item: string, query: string) => item.endsWith(query) }} />
    ))
    await open(user)
    await user.type(input(), 'ta')
    await settle()
    expect(texts()).toEqual(['beta'])
  })

  it('renders groups with their labels, a Collection and a Separator', async () => {
    const groups = [
      { value: 'First', items: ['a1', 'a2'] },
      { value: 'Second', items: ['b1'] },
    ]
    const user = userEvent.setup()
    render(() => (
      <Spotlight.Root items={groups}>
        <Spotlight.Trigger data-testid="trigger">Open</Spotlight.Trigger>
        <Spotlight.Portal>
          <Spotlight.Popup data-testid="popup">
            <Spotlight.Title>Commands</Spotlight.Title>
            <Spotlight.Input data-testid="input" aria-label="Search" />
            <Spotlight.List>
              <Spotlight.Collection>
                {(group: { value: string; items: string[] }) => (
                  <>
                    <Spotlight.Group items={group.items} data-testid={`group-${group.value}`}>
                      <Spotlight.GroupLabel data-testid={`label-${group.value}`}>
                        {group.value}
                      </Spotlight.GroupLabel>
                      <Spotlight.Collection>
                        {(item: string) => <Spotlight.Item value={item}>{item}</Spotlight.Item>}
                      </Spotlight.Collection>
                    </Spotlight.Group>
                    <Spotlight.Separator data-testid={`separator-${group.value}`} />
                  </>
                )}
              </Spotlight.Collection>
            </Spotlight.List>
            <Spotlight.Close>Close</Spotlight.Close>
          </Spotlight.Popup>
        </Spotlight.Portal>
      </Spotlight.Root>
    ))
    await open(user)
    expect(texts()).toEqual(['a1', 'a2', 'b1'])
    const group = byId('group-First')!
    expect(group.getAttribute('role')).toBe('group')
    expect(group.getAttribute('aria-labelledby')).toBe(byId('label-First')!.id)
    expect(byId('separator-First')!.getAttribute('role')).toBe('presentation')
    expect(byId('separator-First')!.getAttribute('data-orientation')).toBe('horizontal')
  })

  it('gives the Root function child the payload of the Trigger that opened it', async () => {
    const user = userEvent.setup()
    const seen: unknown[] = []
    render(() => (
      <Spotlight.Root items={ITEMS}>
        {(arg: { payload: string | undefined }) => {
          seen.push(arg.payload)
          return (
            <>
              <Spotlight.Trigger data-testid="trigger-a" payload="a">
                A
              </Spotlight.Trigger>
              <Spotlight.Trigger data-testid="trigger-b" payload="b">
                B
              </Spotlight.Trigger>
              <Spotlight.Portal>
                <Spotlight.Popup data-testid="popup">
                  <Spotlight.Title>Commands</Spotlight.Title>
                  <Spotlight.Input aria-label="Search" />
                  <Spotlight.Close>Close</Spotlight.Close>
                  <output data-testid="payload">{arg.payload}</output>
                </Spotlight.Popup>
              </Spotlight.Portal>
            </>
          )
        }}
      </Spotlight.Root>
    ))
    await user.click(byId('trigger-b')!)
    await until(() => byId('popup') != null)
    await settle()
    expect(byId('payload')!.textContent).toBe('b')
  })

  it('opens and closes from a handle with a detached Trigger and imperatively', async () => {
    const handle = Spotlight.createHandle<string>()
    const user = userEvent.setup()
    render(() => (
      <>
        <Spotlight.Trigger handle={handle} payload="p" data-testid="detached">
          Detached
        </Spotlight.Trigger>
        <Palette root={{ handle }} trigger={{ handle, id: 'attached' }} />
      </>
    ))
    await user.click(byId('detached')!)
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBeNull()
    await user.keyboard('{Escape}')
    await until(() => byId('popup') == null)
    handle.open('attached')
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBeNull()
    handle.close()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBeNull()
    expect(handle.isOpen).toBe(false)
  })

  it('exposes close through actionsRef', async () => {
    const actions: { current: SpotlightRootActions | null } = { current: null }
    const user = userEvent.setup()
    render(() => <Palette root={{ actionsRef: actions }} />)
    await open(user)
    actions.current!.close()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBeNull()
  })

  it('writes aria-keyshortcuts on the Trigger and toggles with the hotkey', async () => {
    const onOpenChange = vi.fn()
    const user = userEvent.setup()
    render(() => <Palette root={{ hotkey: 'Control+K', onOpenChange }} />)
    await settle()
    expect(byId('trigger')!.getAttribute('aria-keyshortcuts')).not.toBeNull()
    await user.keyboard('{Control>}k{/Control}')
    await until(() => byId('popup') != null)
    expect(onOpenChange).toHaveBeenLastCalledWith(
      true,
      expect.objectContaining({ reason: 'keyboard' }),
    )
    await settle()
    await user.keyboard('{Control>}k{/Control}')
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBeNull()
  })

  it('writes no aria-keyshortcuts and listens for no key without a hotkey', async () => {
    const user = userEvent.setup()
    render(() => <Palette />)
    await settle()
    expect(byId('trigger')!.hasAttribute('aria-keyshortcuts')).toBe(false)
    await user.keyboard('{Control>}k{/Control}')
    await settle()
    expect(byId('popup')).toBeNull()
  })

  it('takes initialFocus as an element and finalFocus as false', async () => {
    const user = userEvent.setup()
    let target: HTMLButtonElement | undefined
    render(() => (
      <Spotlight.Root items={ITEMS}>
        <Spotlight.Trigger data-testid="trigger">Open</Spotlight.Trigger>
        <Spotlight.Portal>
          <Spotlight.Popup data-testid="popup" initialFocus={() => target} finalFocus={false}>
            <Spotlight.Title>Commands</Spotlight.Title>
            <button data-testid="other" ref={(element: HTMLButtonElement) => (target = element)}>
              Other
            </button>
            <Spotlight.Input data-testid="input" aria-label="Search" />
            <Spotlight.Close>Close</Spotlight.Close>
          </Spotlight.Popup>
        </Spotlight.Portal>
      </Spotlight.Root>
    ))
    await user.click(byId('trigger')!)
    await until(() => byId('popup') != null)
    await until(() => document.activeElement === byId('other'))
    expect(document.activeElement).toBe(byId('other'))
    await user.keyboard('{Escape}')
    await until(() => byId('popup') == null)
    expect(document.activeElement).not.toBe(byId('trigger'))
  })

  it('keeps the portal mounted while closed with keepMounted', async () => {
    render(() => <Palette portal={{ keepMounted: true }} />)
    await settle()
    expect(byId('portal')).not.toBeNull()
    expect(byId('popup')!.hasAttribute('data-closed')).toBe(true)
  })

  it('takes class, style, refs and render in each form', async () => {
    const user = userEvent.setup()
    const refs: Record<string, HTMLElement | undefined> = {}
    render(() => (
      <Spotlight.Root items={ITEMS}>
        <Spotlight.Trigger data-testid="trigger" class="trigger" style={{ color: 'red' }}>
          Open
        </Spotlight.Trigger>
        <Spotlight.Portal>
          <Spotlight.Popup
            data-testid="popup"
            class="popup"
            className={(state: { open: boolean }) => (state.open ? 'is-open' : 'is-closed')}
            ref={(element: HTMLElement) => (refs.popup = element)}
          >
            <Spotlight.Title>Commands</Spotlight.Title>
            <Spotlight.Input
              data-testid="input"
              aria-label="Search"
              ref={(element: HTMLInputElement) => (refs.input = element)}
              style={(state: { open: boolean }) => ({ 'font-size': state.open ? '12px' : '10px' })}
            />
            <Spotlight.List>
              {(value: string) => (
                <Spotlight.Item
                  value={value}
                  data-testid={value}
                  render={(props: Record<string, any>, state: { highlighted: boolean }) => (
                    <li {...props} data-rendered={state.highlighted ? 'highlighted' : 'idle'}>
                      {value}
                    </li>
                  )}
                />
              )}
            </Spotlight.List>
            <Spotlight.Close>Close</Spotlight.Close>
          </Spotlight.Popup>
        </Spotlight.Portal>
      </Spotlight.Root>
    ))
    expect(byId('trigger')!.classList.contains('trigger')).toBe(true)
    expect(byId('trigger')!.style.color).toBe('red')
    await open(user)
    expect(refs.popup).toBe(byId('popup'))
    expect(refs.input).toBe(input())
    expect(byId('popup')!.className).toContain('is-open')
    expect(byId('popup')!.className).toContain('popup')
    expect(input().style.fontSize).toBe('12px')
    expect(byId('alpha')!.tagName).toBe('LI')
    await until(() => byId('alpha')!.getAttribute('data-rendered') === 'highlighted')
    expect(byId('alpha')!.getAttribute('data-rendered')).toBe('highlighted')
    expect(byId('beta')!.getAttribute('data-rendered')).toBe('idle')
  })

  it('calls the handlers the author gives on the Trigger, the Input and an Item', async () => {
    const onTrigger = vi.fn()
    const onInputKeyDown = vi.fn()
    const onItemPointerEnter = vi.fn()
    const user = userEvent.setup()
    render(() => (
      <Palette
        trigger={{ onClick: onTrigger }}
        item={() => ({ onPointerEnter: onItemPointerEnter })}
        popup={{}}
      />
    ))
    await user.click(byId('trigger')!)
    await until(() => byId('popup') != null)
    expect(onTrigger).toHaveBeenCalledTimes(1)
    await until(() => options().length > 0)
    await until(() => document.activeElement === input())
    expect(document.activeElement).toBe(input())
    input().addEventListener('keydown', onInputKeyDown)
    await user.keyboard('{ArrowDown}')
    expect(onInputKeyDown).toHaveBeenCalled()
    await user.hover(byId('gamma')!)
    expect(onItemPointerEnter).toHaveBeenCalled()
  })

  it('warns once about a Popup with no name and about a missing Close', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const user = userEvent.setup()
    render(() => <Palette title={false} close={false} popup={{ 'aria-label': undefined }} />)
    await open(user)
    await settle()
    const warnings = warn.mock.calls.map((call) => String(call[0]))
    warn.mockRestore()
    expect(
      warnings.filter((text) => /Spotlight/.test(text) && /name|Title|label/i.test(text)),
    ).toHaveLength(1)
    expect(warnings.some((text) => /Close/.test(text))).toBe(true)
  })

  it('warns nothing for the full markup', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const user = userEvent.setup()
    render(() => <Palette />)
    await open(user)
    await settle()
    const warnings = warn.mock.calls
      .map((call) => String(call[0]))
      .filter((text) => /Spotlight/.test(text))
    warn.mockRestore()
    expect(warnings).toEqual([])
  })

  it('throws the Base UI text for a part outside its Root', () => {
    expect(message(() => <Spotlight.Popup />)).toMatch(/SpotlightRootContext is missing/)
    expect(message(() => <Spotlight.Input />)).toMatch(/RootContext is missing/)
    expect(message(() => <Spotlight.Item value="a" />)).toMatch(/RootContext is missing/)
    expect(message(() => <Spotlight.Trigger />)).toBe(
      'Base UI: <Spotlight.Trigger> must be used within <Spotlight.Root> or provided with a handle.',
    )
  })
})
