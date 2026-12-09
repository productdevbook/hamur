import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { fireEvent } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import { Menu } from '../src/menu'

/** Waits for Solid's flush and the frame-deferred work (focus, transitions) that follows it. */
async function settle() {
  flush()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 30))
  flush()
}

/** Polls until `condition` holds. */
async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    flush()
  }
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const items = () => Array.from(document.querySelectorAll<HTMLElement>('[role^="menuitem"]'))

describe('Solid Menu', () => {
  it('exports the parts of upstream', () => {
    const parts = [
      'Root',
      'Trigger',
      'Portal',
      'Backdrop',
      'Positioner',
      'Popup',
      'Arrow',
      'Viewport',
      'Item',
      'LinkItem',
      'Group',
      'GroupLabel',
      'CheckboxItem',
      'CheckboxItemIndicator',
      'RadioGroup',
      'RadioItem',
      'RadioItemIndicator',
      'SubmenuRoot',
      'SubmenuTrigger',
      'Separator',
      'Handle',
      'createHandle',
      'FilterProvider',
      'Input',
      'List',
      'Clear',
      'Empty',
      'useFilter',
    ]
    expect(parts.filter((name) => (Menu as Record<string, unknown>)[name] == null)).toEqual([])
  })

  it('opens on click, moves the highlight with the arrow keys and closes on an item click', async () => {
    const onOpenChange = vi.fn()
    const onClick = vi.fn()
    render(() => (
      <Menu.Root onOpenChange={onOpenChange}>
        <Menu.Trigger data-testid="trigger">Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner data-testid="positioner">
            <Menu.Popup data-testid="popup">
              <Menu.Arrow data-testid="arrow" />
              <Menu.Item>One</Menu.Item>
              <Menu.Separator />
              <Menu.Item onClick={onClick}>Two</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    const user = userEvent.setup()
    const trigger = byId('trigger')!
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    await user.click(trigger)
    await until(() => byId('popup') != null)
    const popup = byId('popup')!
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(popup.getAttribute('role')).toBe('menu')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.getAttribute('aria-controls')).toBe(popup.id)
    expect(byId('positioner')!.getAttribute('data-side')).toBe('bottom')
    expect(document.querySelector('[role="separator"]')).not.toBe(null)

    await user.keyboard('{ArrowDown}')
    await settle()
    expect(document.activeElement).toBe(items()[0])
    await user.keyboard('{ArrowDown}')
    await settle()
    expect(document.activeElement).toBe(items()[1])
    expect(items()[1].hasAttribute('data-highlighted')).toBe(true)
    expect(items()[0].hasAttribute('data-highlighted')).toBe(false)

    await user.click(items()[1])
    await until(() => byId('popup') == null)
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(byId('popup')).toBe(null)
    expect(onOpenChange.mock.lastCall![0]).toBe(false)
    expect(onOpenChange.mock.lastCall![1].reason).toBe('item-press')
  })

  it('labels a group by its label, and checks checkbox and radio items', async () => {
    const onCheckedChange = vi.fn()
    const onValueChange = vi.fn()
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger>Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Group data-testid="group">
                <Menu.GroupLabel data-testid="label" className={() => 'label-class'}>
                  View
                </Menu.GroupLabel>
                <Menu.CheckboxItem
                  data-testid="checkbox"
                  closeOnClick={false}
                  onCheckedChange={onCheckedChange}
                >
                  <Menu.CheckboxItemIndicator data-testid="checkbox-indicator" />
                  Grid
                </Menu.CheckboxItem>
              </Menu.Group>
              <Menu.RadioGroup defaultValue="a" onValueChange={onValueChange}>
                <Menu.RadioItem
                  value="a"
                  data-testid="radio-a"
                  closeOnClick={false}
                  className={(state: any) => (state.checked ? 'checked' : 'unchecked')}
                >
                  A
                  <Menu.RadioItemIndicator data-testid="radio-a-indicator" />
                </Menu.RadioItem>
                <Menu.RadioItem
                  value="b"
                  data-testid="radio-b"
                  closeOnClick={false}
                  render={(props: any) => <li {...props} />}
                >
                  B
                </Menu.RadioItem>
              </Menu.RadioGroup>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    await settle()
    const user = userEvent.setup()
    const label = byId('label')!
    expect(byId('group')!.getAttribute('role')).toBe('group')
    expect(byId('group')!.getAttribute('aria-labelledby')).toBe(label.id)
    expect(label.className).toBe('label-class')

    const checkbox = byId('checkbox')!
    expect(checkbox.getAttribute('role')).toBe('menuitemcheckbox')
    expect(checkbox.getAttribute('aria-checked')).toBe('false')
    expect(byId('checkbox-indicator')).toBe(null)
    await user.click(checkbox)
    await settle()
    expect(onCheckedChange.mock.calls[0][0]).toBe(true)
    expect(checkbox.getAttribute('aria-checked')).toBe('true')
    expect(byId('checkbox-indicator')).not.toBe(null)

    const radioA = byId('radio-a')!
    const radioB = byId('radio-b')!
    expect(radioA.getAttribute('role')).toBe('menuitemradio')
    expect(radioB.tagName).toBe('LI')
    expect(radioA.getAttribute('aria-checked')).toBe('true')
    expect(radioA.className).toBe('checked')
    expect(byId('radio-a-indicator')).not.toBe(null)
    await user.click(radioB)
    await settle()
    expect(onValueChange.mock.calls[0][0]).toBe('b')
    expect(radioB.getAttribute('aria-checked')).toBe('true')
    expect(radioA.getAttribute('aria-checked')).toBe('false')
    expect(radioA.className).toBe('unchecked')
    expect(byId('radio-a-indicator')).toBe(null)
  })

  it('activates an item on release after a press on the trigger and a drag onto it', async () => {
    const onClick = vi.fn()
    const onOpenChange = vi.fn()
    render(() => (
      <Menu.Root onOpenChange={onOpenChange}>
        <Menu.Trigger data-testid="trigger">Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup">
              <Menu.Item>One</Menu.Item>
              <Menu.Item onClick={onClick}>Two</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    fireEvent.mouseDown(byId('trigger')!)
    await until(() => byId('popup') != null)
    // A release counts once the press has lasted long enough to be a drag.
    await new Promise((resolve) => setTimeout(resolve, 250))
    fireEvent.mouseUp(items()[1])
    await until(() => byId('popup') == null)
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(byId('popup')).toBe(null)
    expect(onOpenChange.mock.lastCall![0]).toBe(false)
  })

  it('keeps a kept-mounted popup in the document while closed', async () => {
    const [open, setOpen] = createSignal(true)
    render(() => (
      <Menu.Root open={open()} onOpenChange={setOpen}>
        <Menu.Trigger>Actions</Menu.Trigger>
        <Menu.Portal keepMounted>
          <Menu.Positioner data-testid="positioner">
            <Menu.Popup data-testid="popup">
              <Menu.Item>One</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    await settle()
    expect(byId('popup')!.hasAttribute('data-open')).toBe(true)
    setOpen(false)
    await settle()
    expect(byId('popup')).not.toBe(null)
    expect(byId('popup')!.hasAttribute('data-closed')).toBe(true)
    expect(byId('positioner')!.hidden).toBe(true)
  })

  it('highlights a submenu trigger on hover and opens its submenu inside the parent popup', async () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger>Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="menu">
              <Menu.Item>One</Menu.Item>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger data-testid="submenu-trigger" delay={0}>
                  More
                </Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup data-testid="submenu">
                      <Menu.Item>Nested</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    await settle()
    const user = userEvent.setup()
    const submenuTrigger = byId('submenu-trigger')!
    expect(submenuTrigger.getAttribute('aria-haspopup')).toBe('menu')
    expect(submenuTrigger.hasAttribute('data-highlighted')).toBe(false)

    await user.hover(submenuTrigger)
    await until(() => byId('submenu') != null)
    expect(submenuTrigger.hasAttribute('data-highlighted')).toBe(true)
    expect(submenuTrigger.getAttribute('aria-expanded')).toBe('true')
    // The `aria-owns` owner of the submenu's portal sits in the parent popup, as upstream.
    const owner = byId('menu')!.querySelector('[aria-owns]')
    expect(owner?.getAttribute('aria-owns')).toBe(
      byId('submenu')!.closest('[data-base-ui-portal]')!.id,
    )
  })

  it('keeps a default-open submenu and its parent open when the parent opens from the keyboard', async () => {
    const onOpenChange = vi.fn()
    const onSubmenuOpenChange = vi.fn()
    render(() => (
      <Menu.Root onOpenChange={onOpenChange}>
        <Menu.Trigger data-testid="trigger">Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="menu">
              <Menu.Item>One</Menu.Item>
              <Menu.SubmenuRoot defaultOpen onOpenChange={onSubmenuOpenChange}>
                <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup data-testid="submenu">
                      <Menu.Item>Nested</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    const user = userEvent.setup()
    byId('trigger')!.focus()
    await user.keyboard('{Enter}')
    await until(() => byId('submenu') != null)
    await settle()
    expect(byId('menu')).not.toBe(null)
    expect(byId('submenu')).not.toBe(null)
    expect(onOpenChange.mock.calls.map(([open]) => open)).toEqual([true])
    expect(onSubmenuOpenChange).not.toHaveBeenCalled()
  })

  it('renders the payload of the detached trigger that opened it', async () => {
    const handle = Menu.createHandle<number>()
    render(() => (
      <>
        <Menu.Trigger handle={handle} payload={1} data-testid="trigger-1">
          One
        </Menu.Trigger>
        <Menu.Trigger handle={handle} payload={2} data-testid="trigger-2">
          Two
        </Menu.Trigger>
        <Menu.Root handle={handle}>
          {(arg: { payload: number | undefined }) => (
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup data-testid="popup">
                  <Menu.Item data-testid="content">{arg.payload}</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          )}
        </Menu.Root>
      </>
    ))
    const user = userEvent.setup()
    await user.click(byId('trigger-1')!)
    await until(() => byId('content') != null)
    expect(byId('content')!.textContent).toBe('1')
    expect(byId('trigger-1')!.hasAttribute('data-popup-open')).toBe(true)

    await user.click(byId('trigger-2')!)
    await until(() => byId('content')?.textContent === '2')
    expect(byId('content')!.textContent).toBe('2')
    expect(byId('trigger-2')!.hasAttribute('data-popup-open')).toBe(true)
    expect(byId('trigger-1')!.hasAttribute('data-popup-open')).toBe(false)
    expect(handle.isOpen).toBe(true)

    handle.close()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('filters items by their text and shows the empty state', async () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root open>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid="popup">
                <Menu.Input aria-label="Filter actions" />
                <Menu.List>
                  <Menu.Item>Rename</Menu.Item>
                  <Menu.Item>Delete</Menu.Item>
                </Menu.List>
                <Menu.Empty>No results</Menu.Empty>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))
    await settle()
    const user = userEvent.setup()
    const input = document.querySelector<HTMLInputElement>('input[role="searchbox"]')!
    expect(byId('popup')!.getAttribute('role')).toBe('dialog')
    expect(items().map((item) => item.textContent)).toEqual(['Rename', 'Delete'])

    input.focus()
    await user.type(input, 'del')
    await settle()
    expect(items().map((item) => item.textContent)).toEqual(['Delete'])
    expect(document.querySelector('[role="status"]')).toBe(null)

    await user.clear(input)
    await user.type(input, 'zzz')
    await settle()
    expect(items()).toEqual([])
    const status = document.querySelector('[role="status"]')!
    // The live region's text carries an invisible marker for its first announcement.
    expect(status.textContent).toBe('No results⁠')
    await until(() => status.textContent === 'No results')
    expect(status.textContent).toBe('No results')
  })

  // BN-273: the items of a group register in one batch; each must stay a member of the group.
  it('keeps a group visible while any of its items matches the query', async () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root open>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Filter actions" />
                <Menu.List>
                  <Menu.Group data-testid="file">
                    <Menu.GroupLabel>File</Menu.GroupLabel>
                    <Menu.Item>Save</Menu.Item>
                    <Menu.Item>Rename</Menu.Item>
                    <Menu.Item>Delete</Menu.Item>
                  </Menu.Group>
                  <Menu.Group data-testid="view">
                    <Menu.GroupLabel>View</Menu.GroupLabel>
                    <Menu.Item>Zoom</Menu.Item>
                  </Menu.Group>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))
    await settle()
    const user = userEvent.setup()
    const input = document.querySelector<HTMLInputElement>('input[role="searchbox"]')!
    expect(byId('file')!.hasAttribute('hidden')).toBe(false)
    expect(byId('view')!.hasAttribute('hidden')).toBe(false)

    input.focus()
    await user.type(input, 'save')
    await settle()
    expect(items().map((item) => item.textContent)).toEqual(['Save'])
    expect(byId('file')!.hasAttribute('hidden')).toBe(false)
    expect(byId('view')!.hasAttribute('hidden')).toBe(true)

    await user.clear(input)
    await user.type(input, 'ren')
    await settle()
    expect(items().map((item) => item.textContent)).toEqual(['Rename'])
    expect(byId('file')!.hasAttribute('hidden')).toBe(false)
  })

  it('renders a link item as an anchor', async () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger>Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.LinkItem href="#docs" data-testid="link">
                Docs
              </Menu.LinkItem>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    await settle()
    const link = byId('link')!
    expect(link.tagName).toBe('A')
    expect(link.getAttribute('href')).toBe('#docs')
    expect(link.getAttribute('role')).toBe('menuitem')
  })

  it('focuses the first item with scrolling last when opened by a click without a pointer', async () => {
    render(() => (
      <Menu.Root>
        <Menu.Trigger data-testid="trigger">Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup">
              <Menu.Item data-testid="one">One</Menu.Item>
              <Menu.Item>Two</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    const calls: { element: Element; preventScroll: boolean | undefined }[] = []
    const focus = HTMLElement.prototype.focus
    const spy = vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (
      this: HTMLElement,
      options?: FocusOptions,
    ) {
      calls.push({ element: this, preventScroll: options?.preventScroll })
      focus.call(this, options)
    })
    try {
      // A screen reader's click: `detail` 0, nothing scrolled the trigger into view first.
      fireEvent.click(byId('trigger')!, { detail: 0 })
      await until(() => document.activeElement === byId('one'))
      await settle()
    } finally {
      spy.mockRestore()
    }
    expect(document.activeElement).toBe(byId('one'))
    // Upstream's focus manager focuses the item after the list navigation's `preventScroll`
    // focus, so the item (and the popup with it) is scrolled into view.
    const last = calls.filter((call) => call.element === byId('one')).at(-1)
    expect(last?.preventScroll).toBe(false)
  })
  it('keeps focus that moved into an independent menu before the parent popup focuses its input', async () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root open>
          <Menu.Trigger>Parent</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Filter parent" />
                <Menu.List>
                  <Menu.Item>Parent action</Menu.Item>
                </Menu.List>
                <Menu.Root defaultOpen>
                  <Menu.Trigger>Independent</Menu.Trigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item data-testid="independent-item">Independent action</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.Root>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))
    flush()
    await Promise.resolve()
    flush()
    const item = byId('independent-item')!
    item.focus()
    expect(document.activeElement).toBe(item)
    await settle()
    expect(document.activeElement).toBe(item)
  })
})
