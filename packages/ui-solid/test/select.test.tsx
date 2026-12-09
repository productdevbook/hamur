import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { fireEvent } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import { Select } from '../src/select'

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
const options = () => Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'))

describe('Solid Select', () => {
  it('exports the parts of upstream', () => {
    const parts = [
      'Root',
      'Label',
      'Trigger',
      'Value',
      'Icon',
      'Portal',
      'Backdrop',
      'Positioner',
      'Popup',
      'List',
      'Item',
      'ItemIndicator',
      'ItemText',
      'Arrow',
      'ScrollDownArrow',
      'ScrollUpArrow',
      'Group',
      'GroupLabel',
      'Separator',
    ]
    expect(parts.filter((name) => (Select as Record<string, unknown>)[name] == null)).toEqual([])
  })

  it('opens from the trigger, selects an item and shows its label', async () => {
    const onValueChange = vi.fn()
    render(() => (
      <Select.Root
        name="fruit"
        items={{ apple: 'Apple', pear: 'Pear' }}
        onValueChange={onValueChange}
      >
        <Select.Trigger data-testid="trigger">
          <Select.Value data-testid="value" placeholder="Pick one" />
          <Select.Icon />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup data-testid="popup">
              <Select.Item value="apple">
                <Select.ItemText>Apple</Select.ItemText>
                <Select.ItemIndicator data-testid="indicator-apple" />
              </Select.Item>
              <Select.Item value="pear">
                <Select.ItemText>Pear</Select.ItemText>
                <Select.ItemIndicator data-testid="indicator-pear" />
              </Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))
    const user = userEvent.setup()
    const trigger = byId('trigger')!
    expect(trigger.getAttribute('role')).toBe('combobox')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(byId('value')!.textContent).toBe('Pick one')

    await user.click(trigger)
    await until(() => byId('popup') != null && trigger.getAttribute('aria-expanded') === 'true')
    expect(byId('popup')!.getAttribute('role')).toBe('listbox')
    expect(options()).toHaveLength(2)

    await user.click(options()[1])
    await settle()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('pear')
    expect(byId('value')!.textContent).toBe('Pear')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    const input = document.querySelector<HTMLInputElement>('input[name="fruit"]')!
    expect(input.value).toBe('pear')
  })

  it('calls a function child of Select.Value with the value', async () => {
    render(() => (
      <Select.Root defaultValue="b">
        <Select.Trigger>
          <Select.Value data-testid="value">{(value: string) => `Selected: ${value}`}</Select.Value>
        </Select.Trigger>
      </Select.Root>
    ))
    await settle()
    expect(byId('value')!.textContent).toBe('Selected: b')
  })

  it.each(['disabled', 'readOnly'] as const)(
    'shows the value again in the hidden input after an autofill while %s',
    async (lockState) => {
      const onValueChange = vi.fn()
      render(() => (
        <Select.Root
          name="select"
          disabled={lockState === 'disabled'}
          readOnly={lockState === 'readOnly'}
          onValueChange={onValueChange}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))
      await settle()
      const input = document.querySelector<HTMLInputElement>('input[name="select"]')!
      expect(input.value).toBe('')

      // A disabled input still gets the event: Solid's delegated handlers would skip it.
      fireEvent.input(input, { target: { value: 'b' } })
      await settle()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(input.value).toBe('')
    },
  )

  it('keeps inline styles a consumer ref writes to the popup', async () => {
    let popup: HTMLElement | null = null
    render(() => (
      <Select.Root open>
        <Select.Trigger>Trigger</Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup
              ref={(node: HTMLElement) => {
                node.style.setProperty('transform', 'translateX(10px)')
                popup = node
              }}
            >
              <Select.Item value="1">
                <Select.ItemText>Item 1</Select.ItemText>
              </Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))
    await settle()
    expect(popup).not.toBe(null)
    // The popup's own style (`transition: none` while it starts) is applied a property at a time.
    expect(popup!.style.getPropertyValue('transform')).toBe('translateX(10px)')
  })

  it('keeps the popup mounted when an exit callback reopens it after `unmount`', async () => {
    const actionsRef: { current: { close(): void; unmount(): void } | null } = { current: null }
    const onOpenChange = vi.fn()
    let reopen = true
    const [open, setOpen] = createSignal(true)
    render(() => (
      <Select.Root
        open={open()}
        actionsRef={actionsRef as any}
        onOpenChange={(next: boolean, details: any) => {
          onOpenChange(next, details.reason)
          if (!next) {
            details.preventUnmountOnClose()
          }
          setOpen(next)
        }}
        onOpenChangeComplete={(next: boolean) => {
          if (!next && reopen) {
            reopen = false
            setOpen(true)
          }
        }}
      >
        <Select.Trigger>Trigger</Select.Trigger>
        <Select.Portal>
          <Select.Positioner data-testid="positioner">
            <Select.Popup>
              <Select.Item value="a">a</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))
    await settle()
    actionsRef.current!.close()
    await settle()
    expect(open()).toBe(false)
    expect(onOpenChange).toHaveBeenCalledTimes(1)

    actionsRef.current!.unmount()
    await settle()
    // The popup fell back to anchored positioning (jsdom measures nothing); the reopened popup
    // keeps that, so the trigger getting focus back does not close it as an aligned popup would.
    expect(open()).toBe(true)
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(byId('positioner')!.style.pointerEvents).toBe('')
  })

  it('labels a group by its label and renders a separator', async () => {
    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>Trigger</Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Group data-testid="group">
                <Select.GroupLabel data-testid="label">Fruits</Select.GroupLabel>
                <Select.Item value="a">a</Select.Item>
              </Select.Group>
              <Select.Separator data-testid="separator" />
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))
    await settle()
    const label = byId('label')!
    expect(label.id).not.toBe('')
    expect(byId('group')!.getAttribute('role')).toBe('group')
    expect(byId('group')!.getAttribute('aria-labelledby')).toBe(label.id)
    expect(byId('separator')!.getAttribute('role')).toBe('presentation')
  })

  it('opens again without taking the popup out of the document', async () => {
    // The browser keeps a hidden scroller's offset only while it stays in the document; the
    // inside focus guards that appear on open used to make Solid remove and reinsert the popup.
    render(() => (
      <Select.Root>
        <Select.Trigger data-testid="trigger">Trigger</Select.Trigger>
        <Select.Portal>
          <Select.Positioner alignItemWithTrigger={false}>
            <Select.Popup data-testid="popup">
              <Select.Item value="a">a</Select.Item>
              <Select.Item value="b">b</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))
    const trigger = byId('trigger')!
    // Focus mounts the items while closed, so the popup stays in the document after it closes.
    trigger.focus()
    await until(() => byId('popup') != null)
    fireEvent.click(trigger)
    await until(() => byId('popup')?.hasAttribute('data-open') === true)
    await settle()
    const popup = byId('popup')!
    fireEvent.keyDown(popup, { key: 'Escape' })
    await until(() => !popup.hasAttribute('data-open'))
    await settle()
    expect(popup.isConnected).toBe(true)

    const removed: Node[] = []
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        removed.push(...record.removedNodes)
      }
    })
    observer.observe(document.body, { childList: true, subtree: true })
    fireEvent.click(trigger)
    await until(() => popup.hasAttribute('data-open'))
    await settle()
    observer.disconnect()
    expect(byId('popup')).toBe(popup)
    expect(removed.filter((node) => node === popup || node.contains(popup))).toEqual([])
    // The inside guards are around the popup, as upstream renders them.
    expect(popup.previousElementSibling?.getAttribute('data-type')).toBe('inside')
    expect(popup.nextElementSibling?.getAttribute('data-type')).toBe('inside')
  })

  it('keeps the list and its focused item in the document when both scroll arrows appear', async () => {
    // Without `moveBefore` (WebKit, jsdom), Solid's list reconciliation used to replace the list
    // with the up arrow and insert it again, which dropped the focus and the scroll offset.
    render(() => (
      <Select.Root defaultValue="b">
        <Select.Trigger data-testid="trigger">Trigger</Select.Trigger>
        <Select.Portal>
          <Select.Positioner alignItemWithTrigger={false}>
            <Select.Popup>
              <Select.ScrollUpArrow data-testid="up" />
              <Select.List data-testid="list">
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
                <Select.Item value="c">c</Select.Item>
              </Select.List>
              <Select.ScrollDownArrow data-testid="down" />
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))
    const trigger = byId('trigger')!
    // Focus mounts the items while closed, so the list can be given a scrolled-to-the-middle size.
    trigger.focus()
    await until(() => byId('list') != null)
    const list = byId('list')!
    Object.defineProperties(list, {
      scrollHeight: { configurable: true, value: 300 },
      clientHeight: { configurable: true, value: 100 },
      scrollTop: { configurable: true, value: 50, writable: true },
    })
    expect(byId('up')).toBe(null)
    expect(byId('down')).toBe(null)

    const removed: Node[] = []
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        removed.push(...record.removedNodes)
      }
    })
    observer.observe(document.body, { childList: true, subtree: true })
    fireEvent.click(trigger)
    await until(() => byId('up') != null && byId('down') != null)
    await settle()
    observer.disconnect()

    expect(byId('list')).toBe(list)
    expect(removed.filter((node) => node === list || node.contains(list))).toEqual([])
    const selected = options().find((option) => option.textContent === 'b')!
    expect(document.activeElement).toBe(selected)
  })
})
