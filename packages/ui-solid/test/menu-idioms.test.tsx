import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { fireEvent } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import { ContextMenu } from '../src/context-menu'
import { Dialog } from '../src/dialog'
import { Menu } from '../src/menu'

beforeEach(() => {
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
const items = () => Array.from(document.querySelectorAll<HTMLElement>('[role^="menuitem"]'))

const basic = (rootProps: Record<string, unknown> = {}) => (
  <Menu.Root {...rootProps}>
    <Menu.Trigger data-testid="trigger">Actions</Menu.Trigger>
    <Menu.Portal data-testid="portal">
      <Menu.Backdrop data-testid="backdrop" />
      <Menu.Positioner data-testid="positioner">
        <Menu.Popup data-testid="popup">
          <Menu.Arrow data-testid="arrow" />
          <Menu.Item data-testid="one" label="First">
            One
          </Menu.Item>
          <Menu.Item data-testid="two" disabled>
            Two
          </Menu.Item>
          <Menu.Item data-testid="three" closeOnClick={false}>
            Three
          </Menu.Item>
          <Menu.LinkItem data-testid="link" href="/somewhere">
            Link
          </Menu.LinkItem>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
)

const open = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(byId('trigger')!)
  await until(() => byId('popup')?.hasAttribute('data-open') === true)
  await settle()
}

describe('Menu idioms', () => {
  it('renders the trigger and the popup parts with their roles, ARIA and data attributes', async () => {
    render(() => basic())
    await settle()
    const trigger = byId('trigger')!
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.hasAttribute('data-popup-open')).toBe(false)
    expect(byId('popup')).toBe(null)
    const user = userEvent.setup()
    await open(user)
    const popup = byId('popup')!
    expect(popup.getAttribute('role')).toBe('menu')
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    expect(byId('positioner')!.getAttribute('data-side')).toBe('bottom')
    expect(byId('positioner')!.hasAttribute('data-open')).toBe(true)
    expect(byId('backdrop')!.hasAttribute('data-open')).toBe(true)
    expect(byId('arrow')).not.toBe(null)
    expect(items().length).toBe(4)
    expect(byId('two')!.getAttribute('aria-disabled')).toBe('true')
    expect(byId('two')!.hasAttribute('data-disabled')).toBe(true)
    expect(byId('link')!.tagName).toBe('A')
    expect(byId('link')!.getAttribute('href')).toBe('/somewhere')
  })

  it('reports the open change with its reason, and calls onOpenChangeComplete', async () => {
    const onOpenChange = vi.fn()
    const onOpenChangeComplete = vi.fn()
    render(() => basic({ onOpenChange, onOpenChangeComplete }))
    await settle()
    const user = userEvent.setup()
    await open(user)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    await until(() => onOpenChangeComplete.mock.calls.length > 0)
    expect(onOpenChangeComplete.mock.calls[0][0]).toBe(true)
    await user.keyboard('{Escape}')
    await until(() => byId('popup') == null)
    expect(onOpenChange.mock.lastCall![0]).toBe(false)
    expect(onOpenChange.mock.lastCall![1].reason).toBe('escape-key')
    expect(byId('popup')).toBe(null)
  })

  it('is controlled by open, and a canceled change keeps it', async () => {
    const [openState, setOpen] = createSignal(false)
    const onOpenChange = vi.fn((_next: boolean, details: any) => {
      details.cancel()
    })
    render(() =>
      basic({
        get open() {
          return openState()
        },
        onOpenChange,
      }),
    )
    await settle()
    const user = userEvent.setup()
    await user.click(byId('trigger')!)
    await settle()
    expect(onOpenChange).toHaveBeenCalled()
    expect(byId('popup')).toBe(null)
    setOpen(true)
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)
  })

  it('closes on an item click, not with closeOnClick false', async () => {
    render(() => basic({ defaultOpen: true }))
    await until(() => byId('popup') != null)
    await settle()
    const user = userEvent.setup()
    await user.click(byId('three')!)
    await settle()
    expect(byId('popup')).not.toBe(null)
    await user.click(byId('one')!)
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('does not activate a disabled item', async () => {
    const onClick = vi.fn()
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger data-testid="trigger">Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup">
              <Menu.Item data-testid="a">A</Menu.Item>
              <Menu.Item data-testid="b" disabled onClick={onClick}>
                B
              </Menu.Item>
              <Menu.Item data-testid="c">C</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    await until(() => byId('popup') != null)
    await settle()
    const user = userEvent.setup()
    await user.click(byId('b')!)
    await settle()
    expect(onClick).not.toHaveBeenCalled()
    expect(byId('popup')).not.toBe(null)
  })

  it('stops at the end with loopFocus false, and takes the typeahead from the label', async () => {
    render(() => basic({ loopFocus: false }))
    await settle()
    const user = userEvent.setup()
    await open(user)
    await user.keyboard('{ArrowDown}')
    await settle()
    await user.keyboard('{End}')
    await settle()
    const last = items()[items().length - 1]
    expect(document.activeElement).toBe(last)
    await user.keyboard('{ArrowDown}')
    await settle()
    expect(document.activeElement).toBe(last)
    await user.keyboard('{Home}')
    await settle()
    expect(document.activeElement).toBe(items()[0])
    await user.keyboard('f')
    await settle()
    expect(document.activeElement).toBe(byId('one'))
  })

  it('navigates the items of a Menu.List with the arrow keys and activates the highlighted one', async () => {
    const onClick = vi.fn()
    render(() => (
      <Menu.Root>
        <Menu.Trigger data-testid="trigger">Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup">
              <Menu.List data-testid="list">
                <Menu.Item data-testid="a">A</Menu.Item>
                <Menu.Item data-testid="b" onClick={onClick}>
                  B
                </Menu.Item>
                <Menu.Item data-testid="c">C</Menu.Item>
              </Menu.List>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    await settle()
    const user = userEvent.setup()
    await open(user)
    await user.keyboard('{ArrowDown}')
    await settle()
    expect(document.activeElement).toBe(byId('a'))
    await user.keyboard('{ArrowDown}')
    await settle()
    expect(document.activeElement).toBe(byId('b'))
    expect(byId('b')!.hasAttribute('data-highlighted')).toBe(true)
    await user.keyboard('{Enter}')
    await until(() => byId('popup') == null)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('calls onItemHighlighted with the item and its reason', async () => {
    const onItemHighlighted = vi.fn()
    render(() => basic({ onItemHighlighted }))
    await settle()
    const user = userEvent.setup()
    await open(user)
    await user.keyboard('{ArrowDown}')
    await settle()
    const call = onItemHighlighted.mock.calls.find((entry) => entry[0] === byId('one'))
    expect(call).toBeDefined()
    expect(call![1].reason).toBe('keyboard')
  })

  it('does not highlight on hover when highlightItemOnHover is false', async () => {
    render(() => basic({ highlightItemOnHover: false, defaultOpen: true }))
    await until(() => byId('popup') != null)
    await settle()
    fireEvent.pointerMove(byId('one')!)
    fireEvent.mouseMove(byId('one')!)
    await settle()
    expect(byId('one')!.hasAttribute('data-highlighted')).toBe(false)
  })

  it('opens on hover with openOnHover', async () => {
    render(() => (
      <Menu.Root>
        <Menu.Trigger data-testid="trigger" openOnHover delay={0}>
          Actions
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup">
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    await settle()
    const user = userEvent.setup()
    await user.hover(byId('trigger')!)
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)
  })

  it('does not open a disabled menu', async () => {
    render(() => basic({ disabled: true }))
    await settle()
    const user = userEvent.setup()
    await user.click(byId('trigger')!)
    await settle()
    expect(byId('popup')).toBe(null)
    expect(byId('trigger')!.hasAttribute('data-disabled')).toBe(true)
  })

  it('exposes actionsRef with close and unmount', async () => {
    const actionsRef: { current: { close(): void; unmount(): void } | null } = { current: null }
    render(() => basic({ actionsRef, defaultOpen: true }))
    await until(() => byId('popup') != null)
    expect(typeof actionsRef.current?.close).toBe('function')
    expect(typeof actionsRef.current?.unmount).toBe('function')
    actionsRef.current!.close()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('keeps the popup mounted with keepMounted on the portal', async () => {
    render(() => (
      <Menu.Root>
        <Menu.Trigger data-testid="trigger">Actions</Menu.Trigger>
        <Menu.Portal keepMounted>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup">
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    await settle()
    expect(byId('popup')).not.toBe(null)
    expect(byId('popup')!.hasAttribute('data-closed')).toBe(true)
  })

  it('takes class and style, render and ref', async () => {
    let ref: HTMLElement | undefined
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger
          data-testid="trigger"
          className={(state: any) => (state.open ? 'is-open' : 'is-closed')}
        >
          Actions
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup" style={{ color: 'red' }}>
              <Menu.Item
                data-testid="one"
                ref={(element: HTMLElement) => (ref = element)}
                render={(props: any, state: any) => (
                  <li {...props} data-highlighted-state={String(state.highlighted)} />
                )}
              >
                One
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    await until(() => byId('popup') != null)
    await settle()
    expect(byId('trigger')!.className).toContain('is-open')
    expect(byId('popup')!.style.color).toBe('red')
    expect(byId('one')!.tagName).toBe('LI')
    expect(byId('one')!.getAttribute('data-highlighted-state')).toBe('false')
    expect(ref).toBe(byId('one'))
  })

  it('checks checkbox items controlled and uncontrolled, with an indicator that follows', async () => {
    const [checked, setChecked] = createSignal(false)
    const onCheckedChange = vi.fn()
    const onUncontrolled = vi.fn()
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger>Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup">
              <Menu.CheckboxItem
                data-testid="controlled"
                checked={checked()}
                onCheckedChange={(next: boolean, details: any) => {
                  onCheckedChange(next, details.reason)
                  setChecked(next)
                }}
              >
                <Menu.CheckboxItemIndicator data-testid="controlled-indicator" />
                Controlled
              </Menu.CheckboxItem>
              <Menu.CheckboxItem
                data-testid="uncontrolled"
                defaultChecked
                onCheckedChange={onUncontrolled}
              >
                <Menu.CheckboxItemIndicator data-testid="uncontrolled-indicator" />
                Uncontrolled
              </Menu.CheckboxItem>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    await until(() => byId('popup') != null)
    await settle()
    const user = userEvent.setup()
    expect(byId('controlled')!.getAttribute('role')).toBe('menuitemcheckbox')
    expect(byId('controlled')!.getAttribute('aria-checked')).toBe('false')
    expect(byId('controlled-indicator')).toBe(null)
    expect(byId('uncontrolled-indicator')).not.toBe(null)
    await user.click(byId('controlled')!)
    await settle()
    expect(onCheckedChange).toHaveBeenCalledWith(true, 'item-press')
    expect(byId('controlled')!.getAttribute('aria-checked')).toBe('true')
    expect(byId('controlled')!.hasAttribute('data-checked')).toBe(true)
    expect(byId('controlled-indicator')).not.toBe(null)
    expect(byId('popup')).not.toBe(null)
    await user.click(byId('uncontrolled')!)
    await settle()
    expect(onUncontrolled.mock.calls[0][0]).toBe(false)
    expect(byId('uncontrolled')!.getAttribute('aria-checked')).toBe('false')
  })

  it('selects radio items in a group, with keepMounted indicators', async () => {
    const onValueChange = vi.fn()
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger>Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup">
              <Menu.RadioGroup
                data-testid="group"
                defaultValue="a"
                onValueChange={(value: any, details: any) => onValueChange(value, details.reason)}
              >
                <Menu.RadioItem data-testid="a" value="a">
                  <Menu.RadioItemIndicator data-testid="ia" keepMounted />A
                </Menu.RadioItem>
                <Menu.RadioItem data-testid="b" value="b">
                  <Menu.RadioItemIndicator data-testid="ib" keepMounted />B
                </Menu.RadioItem>
              </Menu.RadioGroup>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    await until(() => byId('popup') != null)
    await settle()
    const user = userEvent.setup()
    expect(byId('group')!.getAttribute('role')).toBe('group')
    expect(byId('a')!.getAttribute('role')).toBe('menuitemradio')
    expect(byId('a')!.getAttribute('aria-checked')).toBe('true')
    expect(byId('ib')!.hasAttribute('data-unchecked')).toBe(true)
    await user.click(byId('b')!)
    await settle()
    expect(onValueChange).toHaveBeenCalledWith('b', 'item-press')
    expect(byId('b')!.getAttribute('aria-checked')).toBe('true')
    expect(byId('a')!.getAttribute('aria-checked')).toBe('false')
  })

  it('labels a group with its label', async () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger>Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup">
              <Menu.Group data-testid="group">
                <Menu.GroupLabel data-testid="label">View</Menu.GroupLabel>
                <Menu.Item>One</Menu.Item>
              </Menu.Group>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    await until(() => byId('popup') != null)
    await settle()
    expect(byId('group')!.getAttribute('aria-labelledby')).toBe(byId('label')!.id)
  })

  it('opens a submenu with the arrow key and returns to its trigger on ArrowLeft', async () => {
    const onOpenChange = vi.fn()
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger>Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup">
              <Menu.SubmenuRoot onOpenChange={onOpenChange}>
                <Menu.SubmenuTrigger data-testid="sub-trigger">More</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner data-testid="sub-positioner">
                    <Menu.Popup data-testid="sub-popup">
                      <Menu.Item data-testid="inner">Inner</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
              <Menu.Item>Other</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    await until(() => byId('popup') != null)
    await settle()
    const user = userEvent.setup()
    const trigger = byId('sub-trigger')!
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu')
    expect(trigger.getAttribute('role')).toBe('menuitem')
    trigger.focus()
    await settle()
    await user.keyboard('{ArrowRight}')
    await until(() => byId('sub-popup') != null)
    await settle()
    expect(byId('sub-popup')).not.toBe(null)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    await user.keyboard('{ArrowLeft}')
    await until(() => byId('sub-popup') == null)
    expect(byId('sub-popup')).toBe(null)
    expect(document.activeElement).toBe(trigger)
    expect(byId('popup')).not.toBe(null)
  })

  it('renders the payload of a detached trigger with a handle', async () => {
    const handle = Menu.createHandle<string>()
    render(() => (
      <>
        <Menu.Trigger data-testid="trigger-a" handle={handle} payload="alpha">
          A
        </Menu.Trigger>
        <Menu.Trigger data-testid="trigger-b" handle={handle} payload="beta">
          B
        </Menu.Trigger>
        <Menu.Root handle={handle}>
          {({ payload }: { payload: string | undefined }) => (
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup data-testid="popup">
                  <Menu.Item data-testid="payload">{payload}</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          )}
        </Menu.Root>
      </>
    ))
    await settle()
    const user = userEvent.setup()
    await user.click(byId('trigger-b')!)
    await until(() => byId('payload') != null)
    expect(byId('payload')!.textContent).toBe('beta')
    expect(handle.isOpen).toBe(true)
    handle.close()
    await until(() => byId('popup') == null)
    expect(handle.isOpen).toBe(false)
  })

  it('marks the trigger that opened a controlled menu and keeps it when a close is vetoed', async () => {
    const [openState, setOpen] = createSignal(false)
    render(() => (
      <>
        <Menu.Root
          open={openState()}
          onOpenChange={(next: boolean) => {
            if (next) setOpen(true)
          }}
        >
          <Menu.Trigger data-testid="trigger">Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid="popup">
                <Menu.Item>Item</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
        <button type="button" data-testid="outside">
          Outside
        </button>
      </>
    ))
    await settle()
    const user = userEvent.setup()
    await user.click(byId('trigger')!)
    await until(() => byId('popup') != null)
    await settle()
    expect(byId('trigger')!.getAttribute('aria-expanded')).toBe('true')
    expect(byId('trigger')!.hasAttribute('data-popup-open')).toBe(true)
    await user.click(byId('outside')!)
    await settle()
    expect(byId('popup')).not.toBe(null)
    expect(byId('trigger')!.hasAttribute('data-popup-open')).toBe(true)
  })

  it.each([{ prop: 'open' }, { prop: 'defaultOpen' }])(
    'marks the first trigger of a menu that renders $prop',
    async ({ prop }) => {
      render(() => (
        <Menu.Root {...{ [prop]: true }}>
          <Menu.Trigger data-testid="trigger-a">A</Menu.Trigger>
          <Menu.Trigger data-testid="trigger-b">B</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid="popup">
                <Menu.Item>One</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))
      await until(() => byId('popup') != null)
      await settle()
      expect(byId('trigger-a')!.getAttribute('aria-expanded')).toBe('true')
      expect(byId('trigger-a')!.hasAttribute('data-popup-open')).toBe(true)
      expect(byId('trigger-b')!.getAttribute('aria-expanded')).toBe('false')
    },
  )

  it('opens a controlled menu on triggerId', async () => {
    render(() => (
      <Menu.Root open triggerId="b">
        <Menu.Trigger id="a" data-testid="trigger-a">
          A
        </Menu.Trigger>
        <Menu.Trigger id="b" data-testid="trigger-b">
          B
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup">
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    await until(() => byId('popup') != null)
    await settle()
    expect(byId('trigger-b')!.getAttribute('aria-expanded')).toBe('true')
    expect(byId('trigger-a')!.getAttribute('aria-expanded')).toBe('false')
  })

  it('filters through FilterProvider, Input, List, Clear and Empty', async () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid="popup">
                <Menu.Input data-testid="input" />
                <Menu.Clear data-testid="clear" />
                <Menu.List data-testid="list">
                  <Menu.Item data-testid="apple">Apple</Menu.Item>
                  <Menu.Item data-testid="pear">Pear</Menu.Item>
                </Menu.List>
                <Menu.Empty data-testid="empty">Nothing</Menu.Empty>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))
    await until(() => byId('popup') != null)
    await settle()
    const user = userEvent.setup()
    expect(byId('list')!.getAttribute('role')).toBe('menu')
    expect(byId('popup')!.getAttribute('role')).not.toBe('menu')
    await user.click(byId('input')!)
    await user.keyboard('pea')
    await settle()
    expect(byId('apple')).toBe(null)
    expect(byId('pear')).not.toBe(null)
    await user.keyboard('zz')
    await settle()
    expect(byId('empty')).not.toBe(null)
    await user.click(byId('clear')!)
    await settle()
    expect((byId('input') as HTMLInputElement).value).toBe('')
    expect(byId('apple')).not.toBe(null)
  })

  it('clears a pointer highlight on pointer leave in a filterable menu', async () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid="popup">
                <Menu.Input aria-label="Filter actions" />
                <Menu.List>
                  <Menu.Item data-testid="rename">Rename</Menu.Item>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))
    await until(() => byId('popup') != null)
    await settle()
    const user = userEvent.setup()
    await user.hover(byId('rename')!)
    await until(() => byId('rename')!.hasAttribute('data-highlighted'))
    expect(byId('rename')!.hasAttribute('data-highlighted')).toBe(true)
    await user.unhover(byId('rename')!)
    await until(() => !byId('rename')!.hasAttribute('data-highlighted'))
    expect(byId('rename')!.hasAttribute('data-highlighted')).toBe(false)
  })

  it.each([{ autoHighlight: 'always' }, { autoHighlight: true }])(
    'highlights the first match while typing with autoHighlight $autoHighlight',
    async ({ autoHighlight }) => {
      render(() => (
        <Menu.FilterProvider autoHighlight={autoHighlight as boolean | 'always'}>
          <Menu.Root open>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup data-testid="popup">
                  <Menu.Input data-testid="input" aria-label="Filter actions" />
                  <Menu.List>
                    <Menu.Item data-testid="rename">Rename</Menu.Item>
                    <Menu.Item data-testid="delete">Delete</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))
      await until(() => byId('popup') != null)
      await settle()
      const user = userEvent.setup()
      await user.click(byId('input')!)
      await user.keyboard('del')
      await until(() => byId('delete')!.hasAttribute('data-highlighted'))
      expect(byId('delete')!.hasAttribute('data-highlighted')).toBe(true)
      await user.keyboard('zzz')
      await settle()
      expect(byId('input')!.hasAttribute('aria-activedescendant')).toBe(false)
    },
  )

  it('keeps the highlight when an item text changes with autoHighlight always', async () => {
    const [count, setCount] = createSignal(1)
    render(() => (
      <Menu.FilterProvider autoHighlight="always">
        <Menu.Root open>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid="popup">
                <Menu.Input data-testid="input" aria-label="Filter actions" />
                <Menu.List>
                  <Menu.Item data-testid="inbox">Inbox ({count()})</Menu.Item>
                  <Menu.Item data-testid="archive">Archive</Menu.Item>
                  <Menu.Item data-testid="delete">Delete</Menu.Item>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))
    await until(() => byId('popup') != null)
    await settle()
    const user = userEvent.setup()
    byId('input')!.focus()
    await user.keyboard('{ArrowDown}{ArrowDown}')
    await until(() => byId('delete')!.hasAttribute('data-highlighted'))
    expect(byId('delete')!.hasAttribute('data-highlighted')).toBe(true)
    setCount(2)
    await settle()
    expect(byId('inbox')!.textContent).toBe('Inbox (2)')
    expect(byId('delete')!.hasAttribute('data-highlighted')).toBe(true)
  })

  it('keeps a pointer highlight with autoHighlight always', async () => {
    render(() => (
      <Menu.FilterProvider autoHighlight="always">
        <Menu.Root open>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid="popup">
                <Menu.Input aria-label="Filter actions" />
                <Menu.List>
                  <Menu.Item data-testid="rename">Rename</Menu.Item>
                  <Menu.Item data-testid="delete">Delete</Menu.Item>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))
    await until(() => byId('popup') != null)
    await settle()
    const user = userEvent.setup()
    await user.hover(byId('delete')!)
    await until(() => byId('delete')!.hasAttribute('data-highlighted'))
    expect(byId('delete')!.hasAttribute('data-highlighted')).toBe(true)
    await user.unhover(byId('delete')!)
    await settle()
    expect(byId('delete')!.hasAttribute('data-highlighted')).toBe(true)
  })

  it('previews the highlighted label while the menu navigates with an inline filter', async () => {
    const onActivate = vi.fn()
    const [label, setLabel] = createSignal<string | undefined>(undefined)
    render(() => (
      <Menu.FilterProvider
        autoHighlight="always"
        filter={(text: string, query: string) => text.includes(query)}
      >
        <Menu.Root
          defaultOpen
          onItemHighlighted={(_: unknown, details: any) => setLabel(details.label)}
        >
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid="popup">
                <Menu.Input data-testid="input" aria-label="Filter actions" />
                <Menu.List>
                  <Menu.Item onClick={() => onActivate('Rename')}>Rename</Menu.Item>
                  <Menu.Item data-testid="delete" onClick={() => onActivate('Delete')}>
                    Delete
                  </Menu.Item>
                </Menu.List>
                <div data-testid="preview">{label()}</div>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))
    await until(() => byId('popup') != null)
    await settle()
    const user = userEvent.setup()
    await until(() => document.activeElement === byId('input'))
    expect(byId('preview')!.textContent).toBe('Rename')
    await user.keyboard('{ArrowDown}')
    await settle()
    expect(byId('input')!.getAttribute('aria-activedescendant')).toBe(byId('delete')!.id)
    expect(byId('preview')!.textContent).toBe('Delete')
    await user.keyboard('{Enter}')
    expect(onActivate).toHaveBeenCalledExactlyOnceWith('Delete')
  })

  it('does not report a cleared highlight when the menu unmounts', async () => {
    const onItemHighlighted = vi.fn()
    const { unmount } = render(() => basic({ defaultOpen: true, onItemHighlighted }))
    await until(() => byId('popup') != null)
    await settle()
    byId('one')!.focus()
    await settle()
    expect(onItemHighlighted).toHaveBeenCalled()
    onItemHighlighted.mockClear()
    unmount()
    flush()
    await settle()
    expect(onItemHighlighted).not.toHaveBeenCalled()
  })

  it('keeps navigating and reports again after onItemHighlighted is removed and added back', async () => {
    const onItemHighlighted = vi.fn()
    const [callback, setCallback] = createSignal<
      ((item: unknown, details: any) => void) | undefined
    >(onItemHighlighted)
    render(() => (
      <Menu.Root onItemHighlighted={callback()}>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup">
              <Menu.Item data-testid="one">One</Menu.Item>
              <Menu.Item data-testid="two">Two</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    await settle()
    const user = userEvent.setup()
    byId('trigger')!.focus()
    await user.keyboard('{Enter}')
    await until(() => document.activeElement === byId('one'))
    expect(document.activeElement).toBe(byId('one'))
    setCallback(undefined)
    await settle()
    await user.keyboard('{ArrowDown}')
    await settle()
    expect(document.activeElement).toBe(byId('two'))
    setCallback(() => onItemHighlighted)
    await settle()
    onItemHighlighted.mockClear()
    await user.keyboard('{ArrowUp}')
    await settle()
    expect(onItemHighlighted).toHaveBeenLastCalledWith(
      byId('one'),
      expect.objectContaining({ reason: 'keyboard' }),
    )
  })

  it('follows a controlled query', async () => {
    const [query, setQuery] = createSignal('')
    render(() => (
      <Menu.FilterProvider value={query()} onValueChange={(next: string) => setQuery(next)}>
        <Menu.Root open>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid="popup">
                <Menu.Input data-testid="input" aria-label="Filter actions" />
                <Menu.List>
                  <Menu.Item data-testid="rename">Rename</Menu.Item>
                  <Menu.Item data-testid="delete">Delete</Menu.Item>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))
    await until(() => byId('popup') != null)
    await settle()
    const user = userEvent.setup()
    await user.click(byId('input')!)
    await user.keyboard('del')
    await settle()
    expect(query()).toBe('del')
    expect(byId('rename')).toBe(null)
    expect(byId('delete')).not.toBe(null)
    setQuery('')
    await settle()
    expect(byId('rename')).not.toBe(null)
  })

  it('passes the filter value, onValueChange and a custom filter', async () => {
    const onValueChange = vi.fn()
    render(() => (
      <Menu.FilterProvider
        defaultValue="x"
        onValueChange={onValueChange}
        filter={(item: string, query: string) => item.toLowerCase().startsWith(query.toLowerCase())}
      >
        <Menu.Root defaultOpen>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid="popup">
                <Menu.Input data-testid="input" />
                <Menu.List>
                  <Menu.Item data-testid="apple">Apple</Menu.Item>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))
    await until(() => byId('popup') != null)
    await settle()
    expect((byId('input') as HTMLInputElement).value).toBe('x')
    const user = userEvent.setup()
    await user.clear(byId('input')!)
    await user.keyboard('a')
    await settle()
    expect(onValueChange).toHaveBeenCalled()
    expect(byId('apple')).not.toBe(null)
  })

  it('opens a ContextMenu on a context menu event with the same parts', async () => {
    const onOpenChange = vi.fn()
    render(() => (
      <ContextMenu.Root onOpenChange={onOpenChange}>
        <ContextMenu.Trigger data-testid="trigger">Area</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner data-testid="positioner">
            <ContextMenu.Popup data-testid="popup">
              <ContextMenu.Item data-testid="one">One</ContextMenu.Item>
              <ContextMenu.CheckboxItem data-testid="check">Check</ContextMenu.CheckboxItem>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ))
    await settle()
    fireEvent.contextMenu(byId('trigger')!, { clientX: 20, clientY: 30 })
    await until(() => byId('popup') != null)
    await settle()
    expect(byId('popup')!.getAttribute('role')).toBe('menu')
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(byId('trigger')!.hasAttribute('data-popup-open')).toBe(true)
    expect(byId('check')!.getAttribute('role')).toBe('menuitemcheckbox')
    const user = userEvent.setup()
    await user.click(byId('one')!)
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('exposes Handle, createHandle and the filter helper', () => {
    expect(Menu.createHandle()).toBeInstanceOf(Menu.Handle)
    expect(typeof Menu.useFilter).toBe('function')
  })

  it('opens a dialog from an item that renders a Dialog.Trigger, though the click closes the menu', async () => {
    const handle = Dialog.createHandle()
    render(() => (
      <>
        <Menu.Root>
          <Menu.Trigger data-testid="trigger">Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid="popup">
                <Menu.Item
                  data-testid="one"
                  render={(props: any) => <Dialog.Trigger handle={handle} {...props} />}
                  nativeButton
                >
                  Open dialog
                </Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
        <Dialog.Root handle={handle}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="dialog">Dialog content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </>
    ))
    const user = userEvent.setup()
    await open(user)
    await user.click(byId('one')!)
    await until(() => byId('dialog') != null)
    expect(byId('dialog')).not.toBe(null)
  })
})
