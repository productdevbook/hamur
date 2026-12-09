import { createSignal, flush } from 'solid-js'
import { fireEvent, render } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { NavigationMenu } from '../src/navigation-menu'
import { enableReactivityDiagnostics, takeReactivityDiagnostics } from './diagnostics'

/** Polls until `condition` holds. */
async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    flush()
  }
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

function Menu(props: {
  rootProps?: Record<string, any>
  keepMounted?: boolean
  onTrigger1PointerDown?: () => void
}) {
  return (
    <NavigationMenu.Root {...props.rootProps}>
      <NavigationMenu.List data-testid="list">
        <NavigationMenu.Item value="one">
          <NavigationMenu.Trigger data-testid="trigger-1">One</NavigationMenu.Trigger>
          <NavigationMenu.Content data-testid="content-1">
            <NavigationMenu.Link href="#a">A</NavigationMenu.Link>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
        <NavigationMenu.Item value="two">
          <NavigationMenu.Trigger data-testid="trigger-2">Two</NavigationMenu.Trigger>
          <NavigationMenu.Content data-testid="content-2">
            <NavigationMenu.Link href="#b">B</NavigationMenu.Link>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
      </NavigationMenu.List>
      <NavigationMenu.Portal keepMounted={props.keepMounted}>
        <NavigationMenu.Positioner data-testid="positioner">
          <NavigationMenu.Popup data-testid="popup">
            <NavigationMenu.Viewport data-testid="viewport" />
          </NavigationMenu.Popup>
        </NavigationMenu.Positioner>
      </NavigationMenu.Portal>
    </NavigationMenu.Root>
  )
}

describe('Solid NavigationMenu', () => {
  it('opens the pressed item into the viewport and switches between items', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(() => <Menu rootProps={{ onValueChange }} />)
    const trigger1 = byId('trigger-1')!
    expect(byId('list')!.tagName).toBe('UL')
    expect(trigger1.closest('nav')).not.toBe(null)
    expect(byId('popup')).toBe(null)
    expect(trigger1.getAttribute('aria-expanded')).toBe('false')

    await user.click(trigger1)
    await until(() => byId('content-1') != null)
    expect(onValueChange.mock.calls[0][0]).toBe('one')
    expect(trigger1.getAttribute('aria-expanded')).toBe('true')
    expect(byId('viewport')!.contains(byId('content-1'))).toBe(true)
    expect(trigger1.getAttribute('aria-controls')).toBe(byId('popup')!.id)

    // A plain click: `user.click` also hovers, which switches the item before the press.
    fireEvent.click(byId('trigger-2')!)
    await until(() => byId('content-1') == null && byId('content-2') != null)
    expect(byId('viewport')!.contains(byId('content-2'))).toBe(true)
    expect(trigger1.getAttribute('aria-expanded')).toBe('false')
    expect(byId('trigger-2')!.getAttribute('aria-expanded')).toBe('true')
  })

  it('follows a controlled value', async () => {
    const [value, setValue] = createSignal<string | null>('two')
    render(() => <Menu rootProps={{ value: value() }} />)
    await until(() => byId('content-2') != null)
    expect(byId('trigger-2')!.getAttribute('aria-expanded')).toBe('true')

    setValue(null)
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
    expect(byId('trigger-2')!.getAttribute('aria-expanded')).toBe('false')
  })

  // BN-268: without animations to await, the unmount after the exit came from inside the effect
  // that waited for it (`reset()` relayed the close). The positioner element leaving the trigger's
  // store a flush later is a DOM measurement and is not asserted here.
  it('closes through a controlled value without relaying the unmount', async () => {
    enableReactivityDiagnostics()
    const [value, setValue] = createSignal<string | null>('two')
    render(() => <Menu rootProps={{ value: value() }} />)
    await until(() => byId('content-2') != null)
    expect(byId('popup')).not.toBe(null)

    setValue(null)
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
    expect(
      takeReactivityDiagnostics().filter(
        (finding) =>
          finding.startsWith('EFFECT_WRITES_OWN_SOURCE') ||
          finding.includes('mountTransition.event'),
      ),
    ).toEqual([])
  })

  // BN-267: the mount transition set `mounted` from an effect that tracked it.
  it('opens and switches items without a reactivity diagnostic', async () => {
    enableReactivityDiagnostics()
    const [value, setValue] = createSignal<string | null>(null)
    render(() => <Menu rootProps={{ value: value() }} />)
    flush()
    expect(byId('popup')).toBe(null)

    setValue('one')
    flush()
    expect(byId('popup')).not.toBe(null)
    await until(() => byId('content-1') != null)
    expect(byId('content-1')).not.toBe(null)

    setValue('two')
    await until(() => byId('content-1') == null && byId('content-2') != null)
    expect(byId('content-2')).not.toBe(null)
    expect(takeReactivityDiagnostics()).toEqual([])
  })

  it('lifts the hover block of the list on trigger pointerdown and keeps it lifted', async () => {
    render(() => <Menu rootProps={{ delay: 0 }} />)
    const trigger1 = byId('trigger-1')!
    const list = byId('list')!

    fireEvent.mouseEnter(trigger1)
    fireEvent.mouseMove(trigger1)
    await until(() => byId('content-1') != null)
    expect(list.style.pointerEvents).toBe('none')

    fireEvent.pointerDown(trigger1, { pointerType: 'mouse' })
    expect(list.style.pointerEvents).toBe('')
    // The style observers have run.
    await new Promise((resolve) => setTimeout(resolve, 20))
    flush()
    expect(list.style.pointerEvents).toBe('')
  })

  it('keeps sizes written to the positioner when its own style changes', async () => {
    const [value, setValue] = createSignal<string | null>('one')
    render(() => <Menu rootProps={{ value: value() }} keepMounted />)
    await until(() => byId('content-1') != null)
    const positioner = byId('positioner')!
    positioner.style.setProperty('--positioner-width', '120px')
    expect(positioner.style.pointerEvents).not.toBe('none')

    setValue(null)
    await until(() => byId('positioner')!.style.pointerEvents === 'none')
    expect(byId('positioner')).toBe(positioner)
    expect(positioner.style.getPropertyValue('--positioner-width')).toBe('120px')
  })
})
