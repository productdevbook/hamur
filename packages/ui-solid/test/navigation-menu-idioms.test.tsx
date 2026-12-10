import { createSignal, flush } from 'solid-js'
import { fireEvent, render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { NavigationMenu } from '../src/navigation-menu'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
}
const until = async (condition: () => boolean) => {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    flush()
  }
}
const key = async (element: Element, name: string) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )
  element.dispatchEvent(new KeyboardEvent('keyup', { key: name, bubbles: true, cancelable: true }))
  await settle()
}
const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

function Menu(props: {
  root?: Record<string, any>
  trigger?: Record<string, any>
  content?: Record<string, any>
  portal?: Record<string, any>
  positioner?: Record<string, any>
  popup?: Record<string, any>
  viewport?: Record<string, any>
  link?: Record<string, any>
  icon?: Record<string, any>
  parts?: boolean
}) {
  return (
    <NavigationMenu.Root data-testid="root" {...props.root}>
      <NavigationMenu.List data-testid="list">
        <NavigationMenu.Item value="one" data-testid="item-1">
          <NavigationMenu.Trigger data-testid="trigger-1" {...props.trigger}>
            One
            <NavigationMenu.Icon data-testid="icon-1" {...props.icon} />
          </NavigationMenu.Trigger>
          <NavigationMenu.Content data-testid="content-1" {...props.content}>
            <NavigationMenu.Link data-testid="link-a" href="#a" {...props.link}>
              A
            </NavigationMenu.Link>
            <NavigationMenu.Link data-testid="link-b" href="#b">
              B
            </NavigationMenu.Link>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
        <NavigationMenu.Item value="two">
          <NavigationMenu.Trigger data-testid="trigger-2">Two</NavigationMenu.Trigger>
          <NavigationMenu.Content data-testid="content-2">
            <NavigationMenu.Link href="#c">C</NavigationMenu.Link>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
        <NavigationMenu.Item>
          <NavigationMenu.Link data-testid="plain-link" href="#plain" active>
            Plain
          </NavigationMenu.Link>
        </NavigationMenu.Item>
      </NavigationMenu.List>
      <NavigationMenu.Portal data-testid="portal" {...props.portal}>
        <NavigationMenu.Backdrop data-testid="backdrop" />
        <NavigationMenu.Positioner data-testid="positioner" {...props.positioner}>
          <NavigationMenu.Popup data-testid="popup" {...props.popup}>
            <NavigationMenu.Arrow data-testid="arrow" />
            <NavigationMenu.Viewport data-testid="viewport" {...props.viewport} />
          </NavigationMenu.Popup>
        </NavigationMenu.Positioner>
      </NavigationMenu.Portal>
    </NavigationMenu.Root>
  )
}

describe('NavigationMenu idioms', () => {
  it('renders the root and list with state attributes, render, ref, className and style', async () => {
    let ref: HTMLElement | null = null
    render(() => (
      <Menu
        root={{
          ref: (element: HTMLElement) => (ref = element),
          className: (state: any) => `r-${state.open}-${state.nested}`,
          style: (state: any) => ({ '--o': String(state.open) }),
          render: (props: any) => <section {...props} />,
        }}
      />
    ))
    await settle()
    const root = byId('root')!
    expect(root.tagName).toBe('SECTION')
    expect(ref).toBe(root)
    expect(root.className).toBe('r-false-false')
    expect(root.style.getPropertyValue('--o')).toBe('false')
    expect(root.hasAttribute('data-open')).toBe(false)
    expect(byId('list')!.tagName).toBe('UL')
    expect(byId('item-1')!.tagName).toBe('LI')
    expect(byId('trigger-1')!.tagName).toBe('BUTTON')
  })

  it('takes the root as a nav, and the popup as a nav', async () => {
    render(() => <Menu root={{ defaultValue: 'one' }} />)
    await until(() => byId('popup') != null)
    expect(byId('root')!.tagName).toBe('NAV')
    expect(byId('popup')!.tagName).toBe('NAV')
    expect(byId('root')!.hasAttribute('data-open')).toBe(true)
    expect(byId('list')!.hasAttribute('data-open')).toBe(true)
  })

  it('marks the trigger and icon of the active item only', async () => {
    render(() => <Menu root={{ defaultValue: 'one' }} />)
    await until(() => byId('popup') != null)
    const [one, two] = [byId('trigger-1')!, byId('trigger-2')!]
    expect(one.getAttribute('aria-expanded')).toBe('true')
    expect(one.hasAttribute('data-popup-open')).toBe(true)
    expect(one.hasAttribute('data-pressed')).toBe(true)
    expect(one.getAttribute('aria-controls')).toBe(byId('popup')!.id)
    expect(two.getAttribute('aria-expanded')).toBe('false')
    expect(two.hasAttribute('data-popup-open')).toBe(false)
    expect(two.hasAttribute('aria-controls')).toBe(false)
    expect(byId('icon-1')!.getAttribute('aria-hidden')).toBe('true')
    expect(byId('icon-1')!.hasAttribute('data-popup-open')).toBe(true)
  })

  it('renders the default icon text and custom children', async () => {
    render(() => <Menu />)
    await settle()
    expect(byId('icon-1')!.textContent).toBe('▼')
  })

  it('renders custom icon children', async () => {
    render(() => <Menu icon={{ children: 'v' }} />)
    await settle()
    expect(byId('icon-1')!.textContent).toBe('v')
  })

  it('opens a controlled value, closes with onValueChange and a reason', async () => {
    const onValueChange = vi.fn()
    const [value, setValue] = createSignal<string | null>(null)
    render(() => <Menu root={{ value: value(), onValueChange }} />)
    await settle()
    fireEvent.click(byId('trigger-1')!)
    await settle()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('one')
    expect(onValueChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(byId('popup')).toBe(null)

    setValue('one')
    await until(() => byId('content-1') != null)
    expect(byId('trigger-1')!.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(byId('trigger-1')!)
    await settle()
    expect(onValueChange).toHaveBeenCalledTimes(2)
    expect(onValueChange.mock.calls[1][0]).toBe(null)
    expect(byId('content-1')).not.toBe(null)
  })

  it('takes a defaultValue and reports the item that opens', async () => {
    const onValueChange = vi.fn()
    render(() => <Menu root={{ defaultValue: 'two', onValueChange }} />)
    await until(() => byId('content-2') != null)
    expect(byId('trigger-2')!.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(byId('trigger-1')!)
    await until(() => byId('content-1') != null)
    expect(onValueChange.mock.calls.at(-1)![0]).toBe('one')
    expect(byId('viewport')!.contains(byId('content-1'))).toBe(true)
  })

  it('does not change when onValueChange cancels', async () => {
    render(() => (
      <Menu
        root={{
          onValueChange: (_: unknown, details: any) => details.cancel(),
        }}
      />
    ))
    await settle()
    fireEvent.click(byId('trigger-1')!)
    await settle()
    expect(byId('popup')).toBe(null)
    expect(byId('trigger-1')!.getAttribute('aria-expanded')).toBe('false')
  })

  it('closes with the escape key and reports it', async () => {
    const onValueChange = vi.fn()
    render(() => <Menu root={{ defaultValue: 'one', onValueChange }} />)
    await until(() => byId('popup') != null)
    byId('trigger-1')!.focus()
    await key(byId('trigger-1')!, 'Escape')
    expect(onValueChange.mock.calls.at(-1)![0]).toBe(null)
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('escape-key')
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('exposes close and unmount through actionsRef, and reports the completed close', async () => {
    const actionsRef: { current: any } = { current: null }
    const onOpenChangeComplete = vi.fn()
    render(() => <Menu root={{ defaultValue: 'one', actionsRef, onOpenChangeComplete }} />)
    await until(() => byId('popup') != null)
    expect(typeof actionsRef.current.close).toBe('function')
    expect(typeof actionsRef.current.unmount).toBe('function')
    actionsRef.current.close()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
    expect(onOpenChangeComplete).toHaveBeenCalledWith(false)
  })

  it('keeps the popup until unmount when onValueChange prevents the unmount', async () => {
    const actionsRef: { current: any } = { current: null }
    render(() => (
      <Menu
        root={{
          defaultValue: 'one',
          actionsRef,
          onValueChange: (_: unknown, details: any) => details.preventUnmountOnClose(),
        }}
      />
    ))
    await until(() => byId('popup') != null)
    actionsRef.current.close()
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 50))
    flush()
    expect(byId('popup')).not.toBe(null)
    actionsRef.current.unmount()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('moves focus along the list with the arrow keys and does not loop', async () => {
    render(() => <Menu />)
    await settle()
    const one = byId('trigger-1')!
    const two = byId('trigger-2')!
    one.focus()
    await settle()
    await key(one, 'ArrowRight')
    expect(document.activeElement).toBe(two)
    await key(two, 'ArrowRight')
    expect(document.activeElement).toBe(byId('plain-link'))
    await key(byId('plain-link')!, 'ArrowRight')
    expect(document.activeElement).toBe(byId('plain-link'))
    await key(byId('plain-link')!, 'ArrowLeft')
    expect(document.activeElement).toBe(two)
  })

  it('stops the arrow keys of the orientation from escaping the list', async () => {
    const delegated = vi.fn()
    const native = vi.fn()
    render(() => (
      <div
        onKeyDown={delegated}
        ref={(element: HTMLElement) => element.addEventListener('keydown', native)}
      >
        <Menu root={{ orientation: 'vertical' }} />
      </div>
    ))
    await settle()
    const trigger = byId('trigger-1')!
    trigger.focus()
    await settle()
    fireEvent.keyDown(trigger, { key: 'ArrowUp' })
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    expect(native).toHaveBeenCalledTimes(0)
    expect(delegated).toHaveBeenCalledTimes(0)
    fireEvent.keyDown(trigger, { key: 'PageDown' })
    expect(native).toHaveBeenCalledTimes(1)
    expect(delegated).toHaveBeenCalledTimes(1)
  })

  it('follows a vertical orientation', async () => {
    render(() => <Menu root={{ orientation: 'vertical' }} />)
    await settle()
    const one = byId('trigger-1')!
    one.focus()
    await settle()
    await key(one, 'ArrowDown')
    expect(document.activeElement).toBe(byId('trigger-2'))
    await key(byId('trigger-2')!, 'ArrowRight')
    expect(document.activeElement).toBe(byId('trigger-2'))
  })

  it('opens a trigger with the arrow key down and the keys inside the content move focus', async () => {
    render(() => <Menu root={{ defaultValue: 'one' }} />)
    await until(() => byId('content-1') != null)
    const a = byId('link-a')!
    const b = byId('link-b')!
    a.focus()
    await settle()
    await key(a, 'ArrowDown')
    expect(document.activeElement).toBe(b)
    await key(b, 'ArrowUp')
    expect(document.activeElement).toBe(a)
  })

  it('marks the active link and closes on a link press with closeOnClick', async () => {
    const onValueChange = vi.fn()
    render(() => (
      <Menu root={{ defaultValue: 'one', onValueChange }} link={{ closeOnClick: true }} />
    ))
    await until(() => byId('content-1') != null)
    expect(byId('plain-link')!.getAttribute('aria-current')).toBe('page')
    expect(byId('plain-link')!.hasAttribute('data-active')).toBe(true)
    expect(byId('link-b')!.hasAttribute('aria-current')).toBe(false)
    byId('link-a')!.addEventListener('click', (event) => event.preventDefault())
    fireEvent.click(byId('link-a')!)
    await settle()
    expect(onValueChange.mock.calls.at(-1)![0]).toBe(null)
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('link-press')
  })

  it('keeps the menu open on a link press without closeOnClick', async () => {
    const onValueChange = vi.fn()
    render(() => <Menu root={{ defaultValue: 'one', onValueChange }} />)
    await until(() => byId('content-1') != null)
    byId('link-a')!.addEventListener('click', (event) => event.preventDefault())
    fireEvent.click(byId('link-a')!)
    await settle()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(byId('popup')).not.toBe(null)
  })

  it('does not open a disabled trigger', async () => {
    const onValueChange = vi.fn()
    render(() => <Menu root={{ onValueChange }} trigger={{ disabled: true }} />)
    await settle()
    const trigger = byId('trigger-1')!
    expect(trigger.hasAttribute('data-disabled')).toBe(true)
    expect(trigger.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(trigger)
    await settle()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(byId('popup')).toBe(null)
  })

  it('takes a non-native trigger as a button role', async () => {
    render(() => (
      <Menu trigger={{ nativeButton: false, render: (props: any) => <div {...props} /> }} />
    ))
    await settle()
    const trigger = byId('trigger-1')!
    expect(trigger.tagName).toBe('DIV')
    expect(trigger.getAttribute('role')).toBe('button')
  })

  it('opens on hover after the delay and closes after the close delay', async () => {
    render(() => <Menu root={{ delay: 0, closeDelay: 0 }} />)
    await settle()
    const trigger = byId('trigger-1')!
    fireEvent.mouseEnter(trigger)
    fireEvent.mouseMove(trigger)
    await until(() => byId('content-1') != null)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    fireEvent.mouseLeave(trigger)
    await until(() => byId('popup') == null)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('marks the content open and switches contents', async () => {
    render(() => <Menu root={{ defaultValue: 'one' }} />)
    await until(() => byId('content-1') != null)
    const content = byId('content-1')!
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.hasAttribute('data-closed')).toBe(false)
    fireEvent.click(byId('trigger-2')!)
    await until(() => byId('content-2') != null)
    expect(byId('content-2')!.hasAttribute('data-open')).toBe(true)
  })

  it('renders a kept content in place, hidden, and in the viewport once it is open', async () => {
    render(() => <Menu content={{ keepMounted: true }} portal={{ keepMounted: true }} />)
    await settle()
    const content = byId('content-1')!
    expect(content.hasAttribute('hidden')).toBe(true)
    expect(content.hasAttribute('data-closed')).toBe(true)
    fireEvent.click(byId('trigger-1')!)
    await until(() => byId('viewport')?.contains(byId('content-1')) ?? false)
    expect(byId('content-1')!.hasAttribute('hidden')).toBe(false)
    expect(byId('content-1')!.hasAttribute('data-open')).toBe(true)
  })

  it('renders the portal, positioner, popup, backdrop and arrow with their attributes', async () => {
    render(() => <Menu root={{ defaultValue: 'one' }} />)
    await until(() => byId('popup') != null)
    expect(byId('portal')!.hasAttribute('data-base-ui-portal')).toBe(true)
    expect(byId('positioner')!.getAttribute('role')).toBe('presentation')
    expect(byId('positioner')!.hasAttribute('data-open')).toBe(true)
    expect(byId('popup')!.getAttribute('tabindex')).toBe('-1')
    expect(byId('popup')!.hasAttribute('data-open')).toBe(true)
    expect(byId('backdrop')!.getAttribute('role')).toBe('presentation')
    expect(byId('backdrop')!.hasAttribute('data-open')).toBe(true)
    expect(byId('arrow')!.getAttribute('aria-hidden')).toBe('true')
    expect(byId('viewport')!.id).not.toBe('')
  })

  it('takes the viewport id and renders it without a positioner', async () => {
    render(() => (
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger data-testid="trigger-1">One</NavigationMenu.Trigger>
            <NavigationMenu.Content data-testid="content-1">Body</NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Viewport id="my-viewport" data-testid="viewport" />
      </NavigationMenu.Root>
    ))
    await until(() => byId('content-1') != null)
    expect(byId('viewport')!.id).toBe('my-viewport')
    expect(byId('viewport')!.contains(byId('content-1'))).toBe(true)
  })

  it('takes the part ref and render on the content, link and popup', async () => {
    let popup: HTMLElement | null = null
    render(() => (
      <Menu
        root={{ defaultValue: 'one' }}
        popup={{ ref: (element: HTMLElement) => (popup = element) }}
        content={{ render: (props: any) => <section {...props} /> }}
        link={{ render: (props: any) => <span {...props} /> }}
      />
    ))
    await until(() => byId('content-1') != null)
    expect(popup).toBe(byId('popup'))
    expect(byId('content-1')!.tagName).toBe('SECTION')
    expect(byId('link-a')!.tagName).toBe('SPAN')
  })

  it('nests a menu in a content and marks it nested', async () => {
    render(() => (
      <NavigationMenu.Root data-testid="outer" defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger data-testid="outer-trigger">One</NavigationMenu.Trigger>
            <NavigationMenu.Content data-testid="outer-content">
              <NavigationMenu.Root data-testid="inner" defaultValue="sub">
                <NavigationMenu.List>
                  <NavigationMenu.Item value="sub">
                    <NavigationMenu.Trigger data-testid="inner-trigger">Sub</NavigationMenu.Trigger>
                    <NavigationMenu.Content data-testid="inner-content">
                      Deep
                    </NavigationMenu.Content>
                  </NavigationMenu.Item>
                </NavigationMenu.List>
                <NavigationMenu.Viewport data-testid="inner-viewport" />
              </NavigationMenu.Root>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Viewport data-testid="outer-viewport" />
      </NavigationMenu.Root>
    ))
    await until(() => byId('inner-content') != null)
    expect(byId('outer')!.tagName).toBe('NAV')
    expect(byId('inner')!.tagName).toBe('DIV')
    expect(byId('inner')!.hasAttribute('data-nested')).toBe(true)
    expect(byId('outer')!.hasAttribute('data-nested')).toBe(false)
    expect(byId('inner-viewport')!.contains(byId('inner-content'))).toBe(true)
  })

  it('adds no document listener for 100 closed instances, and the first press opens one', async () => {
    const added = vi.spyOn(document, 'addEventListener')
    render(() => (
      <>
        {Array.from({ length: 100 }, (_, index) => (
          <NavigationMenu.Root>
            <NavigationMenu.List>
              <NavigationMenu.Item value="a">
                <NavigationMenu.Trigger data-testid={`trigger-${index}`}>A</NavigationMenu.Trigger>
                <NavigationMenu.Content>
                  <NavigationMenu.Link href="#a">A</NavigationMenu.Link>
                </NavigationMenu.Content>
              </NavigationMenu.Item>
            </NavigationMenu.List>
            <NavigationMenu.Portal>
              <NavigationMenu.Positioner>
                <NavigationMenu.Popup data-testid={`popup-${index}`}>
                  <NavigationMenu.Viewport />
                </NavigationMenu.Popup>
              </NavigationMenu.Positioner>
            </NavigationMenu.Portal>
          </NavigationMenu.Root>
        ))}
      </>
    ))
    await settle()
    expect(added).toHaveBeenCalledTimes(0)
    expect(document.querySelectorAll('[aria-expanded="true"]')).toHaveLength(0)

    fireEvent.click(byId('trigger-7')!)
    await settle()
    expect(byId('trigger-7')!.getAttribute('aria-expanded')).toBe('true')
    expect(byId('popup-7')).not.toBe(null)
    expect(document.querySelectorAll('[aria-expanded="true"]')).toHaveLength(1)
    expect(added.mock.calls.length).toBeGreaterThan(0)
    added.mockRestore()
  })
})
