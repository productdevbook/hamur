import { flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { fireEvent } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import { ContextMenu } from '../src/context-menu'
import { Menu } from '../src/menu'

/** Polls until `condition` holds. */
async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    flush()
  }
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

function Basic(props: { rootProps?: Record<string, any>; onItemClick?: () => void }) {
  return (
    <ContextMenu.Root {...props.rootProps}>
      <ContextMenu.Trigger data-testid="trigger">Area</ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner data-testid="positioner">
          <ContextMenu.Popup data-testid="popup">
            <ContextMenu.Item onClick={props.onItemClick}>Copy</ContextMenu.Item>
            <ContextMenu.Separator />
            <ContextMenu.Item>Paste</ContextMenu.Item>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}

describe('Solid ContextMenu', () => {
  it('exports the parts of upstream', () => {
    const parts = [
      'Root',
      'Trigger',
      'Portal',
      'Backdrop',
      'Positioner',
      'Popup',
      'Arrow',
      'Group',
      'GroupLabel',
      'Item',
      'LinkItem',
      'CheckboxItem',
      'CheckboxItemIndicator',
      'RadioGroup',
      'RadioItem',
      'RadioItemIndicator',
      'SubmenuRoot',
      'SubmenuTrigger',
      'Separator',
    ]
    expect(parts.filter((name) => (ContextMenu as Record<string, unknown>)[name] == null)).toEqual(
      [],
    )
  })

  it('opens at the pointer on a right click and closes on an item click', async () => {
    const onOpenChange = vi.fn()
    const onItemClick = vi.fn()
    render(() => <Basic rootProps={{ onOpenChange }} onItemClick={onItemClick} />)
    const trigger = byId('trigger')!
    expect(trigger.hasAttribute('data-popup-open')).toBe(false)
    expect(byId('popup')).toBe(null)

    // The browser's own menu is suppressed over the trigger.
    expect(fireEvent.contextMenu(trigger, { clientX: 40, clientY: 60 })).toBe(false)
    await until(() => byId('popup') != null)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(byId('popup')!.getAttribute('role')).toBe('menu')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    // Positioned at the pointer, with the context menu's offsets, and fixed.
    await until(() => byId('positioner')!.style.position === 'fixed')
    expect(byId('positioner')!.style.position).toBe('fixed')

    const user = userEvent.setup()
    await user.click(document.querySelectorAll<HTMLElement>('[role="menuitem"]')[0])
    await until(() => byId('popup') == null)
    expect(onItemClick).toHaveBeenCalledTimes(1)
    expect(byId('popup')).toBe(null)
    expect(trigger.hasAttribute('data-popup-open')).toBe(false)
  })

  it('opens on a long touch press', async () => {
    render(() => <Basic />)
    const trigger = byId('trigger')!
    expect(trigger.hasAttribute('data-pressing')).toBe(false)
    fireEvent(
      trigger,
      new PointerEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'touch',
        isPrimary: true,
        clientX: 10,
        clientY: 10,
      }),
    )
    flush()
    expect(trigger.getAttribute('data-pressing')).toBe('')
    await new Promise((resolve) => setTimeout(resolve, 100))
    flush()
    expect(byId('popup')).toBe(null)
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)
    expect(trigger.hasAttribute('data-pressing')).toBe(false)
  })

  it('does not open while disabled', async () => {
    render(() => <Basic rootProps={{ disabled: true }} />)
    const trigger = byId('trigger')!
    expect(fireEvent.contextMenu(trigger, { clientX: 40, clientY: 60 })).toBe(true)
    await new Promise((resolve) => setTimeout(resolve, 50))
    flush()
    expect(byId('popup')).toBe(null)
  })

  it('is not the submenu of a menu around it', async () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger>Menu</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="outer-popup">
              <Basic />
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ))
    await until(() => byId('trigger') != null)
    fireEvent.contextMenu(byId('trigger')!, { clientX: 40, clientY: 60 })
    await until(() => byId('popup') != null)
    // A root context menu positions against the pointer, not as a submenu of the outer menu.
    await until(() => byId('positioner')!.style.position === 'fixed')
    expect(byId('positioner')!.getAttribute('data-side')).toBe('bottom')
    expect(byId('outer-popup')).not.toBe(null)
  })
})
