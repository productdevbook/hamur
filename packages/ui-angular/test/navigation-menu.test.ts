import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { NavigationMenu } from '../src/navigation-menu'
import type {
  NavigationMenuRootActions,
  NavigationMenuValueChangeEvent,
} from '../src/navigation-menu'
import { fireEvent, isJSDOM, render, screen, waitFor } from './helpers'

const TEMPLATE = `
  <nav hamurNavigationMenuRoot data-testid="root" [value]="value()!" [defaultValue]="defaultValue!"
    [delay]="0" [closeDelay]="0" [actionsRef]="actionsRef" (valueChange)="onValueChange($event)">
    <ul hamurNavigationMenuList data-testid="list">
      <li hamurNavigationMenuItem value="one">
        <button hamurNavigationMenuTrigger data-testid="trigger-1">One <span hamurNavigationMenuIcon data-testid="icon"></span></button>
        <div hamurNavigationMenuContent data-testid="content-1">
          <a hamurNavigationMenuLink href="#a" data-testid="link-a" [closeOnClick]="true">Link A</a>
          <a hamurNavigationMenuLink href="#c" data-testid="link-c" [active]="true">Link C</a>
        </div>
      </li>
      <li hamurNavigationMenuItem value="two">
        <button hamurNavigationMenuTrigger data-testid="trigger-2">Two</button>
        <div hamurNavigationMenuContent data-testid="content-2">
          <a hamurNavigationMenuLink href="#b">Link B</a>
        </div>
      </li>
      <li hamurNavigationMenuItem>
        <a hamurNavigationMenuLink href="#top" data-testid="top-link">Top</a>
      </li>
    </ul>
    <ng-template hamurNavigationMenuPortal>
      <div hamurNavigationMenuBackdrop data-testid="backdrop"></div>
      <div hamurNavigationMenuPositioner data-testid="positioner" [sideOffset]="8">
        <nav hamurNavigationMenuPopup data-testid="popup">
          <div hamurNavigationMenuArrow data-testid="arrow"></div>
          <div hamurNavigationMenuViewport data-testid="viewport"></div>
        </nav>
      </div>
    </ng-template>
  </nav>
`

function create(options: { defaultValue?: string | null; controlled?: boolean } = {}) {
  const onValueChange = vi.fn()
  @Component({ imports: [NavigationMenu], template: TEMPLATE })
  class Host {
    value = signal<string | null | undefined>(options.controlled ? null : undefined)
    defaultValue = options.defaultValue ?? null
    actionsRef: { current: NavigationMenuRootActions | null } = { current: null }
    onValueChange = (event: NavigationMenuValueChangeEvent) => {
      onValueChange(event.value, event.details)
      if (options.controlled) {
        this.value.set(event.value)
      }
    }
  }
  return { Host, onValueChange }
}

async function hover(element: HTMLElement) {
  await fireEvent.pointerEnter(element, { pointerType: 'mouse' })
  await fireEvent.mouseEnter(element)
  await fireEvent.mouseMove(element)
}

describe('NavigationMenu smoke', () => {
  it('is open from defaultValue with the content in the viewport', async () => {
    const { Host } = create({ defaultValue: 'one' })
    await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    const trigger = screen.getByTestId('trigger-1')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(trigger).toHaveAttribute('aria-controls', screen.getByTestId('popup').id)
    expect(trigger).toHaveAttribute('data-popup-open')
    expect(trigger).toHaveAttribute('data-base-ui-navigation-menu-trigger')
    expect(screen.getByTestId('viewport')).toContainElement(screen.getByTestId('content-1'))
    expect(screen.queryByTestId('content-2')).toBe(null)
    expect(screen.getByTestId('icon')).toHaveAttribute('data-popup-open')
    expect(screen.getByTestId('icon')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('icon').textContent).toBe('▼')
    expect(screen.getByTestId('root')).toHaveAttribute('data-open')
    expect(screen.getByTestId('link-c')).toHaveAttribute('aria-current', 'page')
    expect(screen.getByTestId('link-c')).toHaveAttribute('data-active')
    expect(screen.getByTestId('positioner')).toHaveAttribute('role', 'presentation')
    expect(screen.getByTestId('positioner')).toHaveAttribute('data-side', 'bottom')
    expect(screen.getByTestId('arrow')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('backdrop')).toHaveAttribute('role', 'presentation')
    // The popup, the positioner and the backdrop are in a portal element appended to the body.
    expect(screen.getByTestId('popup').closest('[data-base-ui-portal]')?.parentElement).toBe(
      document.body,
    )
  })

  it('renders the focus guards of the trigger and the viewport without a data-type', async () => {
    const { Host } = create({ defaultValue: 'one' })
    await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    const trigger = screen.getByTestId('trigger-1')
    const viewport = screen.getByTestId('viewport')
    const guards = [
      trigger.nextElementSibling,
      trigger.nextElementSibling?.nextElementSibling?.nextElementSibling,
      viewport.previousElementSibling,
      viewport.nextElementSibling,
    ]
    for (const guard of guards) {
      expect(guard).toHaveAttribute('data-base-ui-focus-guard')
      // Upstream's `FocusGuard` has no `data-type` here; only the portal's guards (`outside`) and
      // the focus manager's (`inside`) have one.
      expect(guard).not.toHaveAttribute('data-type')
    }
  })

  it('opens on hover and closes when the pointer leaves', async () => {
    const { Host, onValueChange } = create({ controlled: true })
    await render(Host)
    expect(screen.queryByTestId('popup')).toBe(null)
    await hover(screen.getByTestId('trigger-1'))
    await waitFor(() => expect(screen.getByTestId('content-1')).toBeVisible())
    expect(onValueChange).toHaveBeenLastCalledWith(
      'one',
      expect.objectContaining({ reason: 'trigger-hover' }),
    )
    await fireEvent.mouseLeave(screen.getByTestId('trigger-1'))
    await waitFor(() => expect(screen.queryByTestId('content-1')).toBe(null))
    expect(onValueChange).toHaveBeenLastCalledWith(
      null,
      expect.objectContaining({ reason: 'trigger-hover' }),
    )
  })

  it('opens with a click, switches to another item and closes with Escape', async () => {
    const { Host, onValueChange } = create()
    const { user } = await render(Host)
    await fireEvent.click(screen.getByTestId('trigger-1'))
    await waitFor(() => expect(screen.getByTestId('content-1')).toBeInTheDocument())
    expect(onValueChange).toHaveBeenLastCalledWith(
      'one',
      expect.objectContaining({ reason: 'trigger-press' }),
    )
    await fireEvent.click(screen.getByTestId('trigger-2'))
    await waitFor(() => expect(screen.getByTestId('content-2')).toBeInTheDocument())
    expect(screen.getByTestId('trigger-2')).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByTestId('trigger-1')).toHaveAttribute('aria-expanded', 'false')
    await user.keyboard('[Escape]')
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onValueChange).toHaveBeenLastCalledWith(
      null,
      expect.objectContaining({ reason: 'escape-key' }),
    )
  })

  it('opens with ArrowDown on a trigger and moves through the content with arrow keys', async () => {
    const { Host, onValueChange } = create()
    const { user } = await render(Host)
    screen.getByTestId('trigger-1').focus()
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(screen.getByTestId('content-1')).toBeInTheDocument())
    expect(onValueChange).toHaveBeenLastCalledWith(
      'one',
      expect.objectContaining({ reason: 'list-navigation' }),
    )
    screen.getByTestId('link-a').focus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByTestId('link-c')).toHaveFocus()
    await user.keyboard('{ArrowUp}')
    expect(screen.getByTestId('link-a')).toHaveFocus()
  })

  it('closes when a link with closeOnClick is pressed', async () => {
    const { Host, onValueChange } = create({ defaultValue: 'one' })
    const { user } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('link-a')).toBeInTheDocument())
    await user.click(screen.getByTestId('link-a'))
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onValueChange).toHaveBeenLastCalledWith(
      null,
      expect.objectContaining({ reason: 'link-press' }),
    )
  })

  it('follows the controlled value', async () => {
    const { Host, onValueChange } = create({ controlled: true })
    const { component, flush } = await render(Host)
    component.value.set('two')
    await flush()
    await waitFor(() => expect(screen.getByTestId('content-2')).toBeInTheDocument())
    await fireEvent.click(screen.getByTestId('trigger-1'))
    await waitFor(() => expect(screen.getByTestId('content-1')).toBeInTheDocument())
    expect(onValueChange).toHaveBeenLastCalledWith('one', expect.anything())
    component.value.set(null)
    await flush()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('closes through the close action', async () => {
    const { Host } = create({ defaultValue: 'one' })
    const { component } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    component.actionsRef.current!.close()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })
})

describe('NavigationMenu back-to-back input (zoneless)', () => {
  it('ends on the last trigger when two triggers are entered in one task', async () => {
    const { Host, onValueChange } = create()
    await render(Host)
    const one = screen.getByTestId('trigger-1')
    const two = screen.getByTestId('trigger-2')
    for (const trigger of [one, two]) {
      trigger.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
      trigger.dispatchEvent(new MouseEvent('mouseenter'))
      trigger.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }))
    }
    await waitFor(() => expect(two).toHaveAttribute('aria-expanded', 'true'))
    await waitFor(() => expect(screen.getByTestId('content-2')).toBeInTheDocument())
    expect(one).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByTestId('content-1')).toBe(null)
    expect(onValueChange.mock.calls.at(-1)![0]).toBe('two')
  })

  it('toggles closed on the second click of one task, which finds the first one rendered', async () => {
    const { Host, onValueChange } = create()
    await render(Host)
    const one = screen.getByTestId('trigger-1')
    one.click()
    expect(one).toHaveAttribute('aria-expanded', 'true')
    one.click()
    await waitFor(() => expect(one).toHaveAttribute('aria-expanded', 'false'))
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual(['one', null])
  })

  it('opens the first item and leaves the focus where the second key sent it', async () => {
    const { Host, onValueChange } = create()
    await render(Host)
    screen.getByTestId('trigger-1').focus()
    const press = (key: string) =>
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
      )
    press('ArrowDown')
    press('ArrowRight')
    await waitFor(() => expect(screen.getByTestId('content-1')).toBeInTheDocument())
    expect(onValueChange.mock.calls[0][0]).toBe('one')
    expect(screen.getByTestId('trigger-2')).toHaveFocus()
  })
})

describe('NavigationMenu nesting', () => {
  it('moves focus with arrow keys through nested triggers in three levels', async () => {
    @Component({
      imports: [NavigationMenu],
      template: `
        <nav hamurNavigationMenuRoot defaultValue="one">
          <ul hamurNavigationMenuList>
            <li hamurNavigationMenuItem value="one">
              <button hamurNavigationMenuTrigger>One</button>
              <div hamurNavigationMenuContent data-testid="content">
                <a hamurNavigationMenuLink href="#a" data-testid="a">A</a>
                <div hamurNavigationMenuRoot defaultValue="two">
                  <ul hamurNavigationMenuList>
                    <li hamurNavigationMenuItem value="two">
                      <button hamurNavigationMenuTrigger data-testid="t2">Two</button>
                      <div hamurNavigationMenuContent data-testid="content2">
                        <a hamurNavigationMenuLink href="#b" data-testid="b">B</a>
                        <div hamurNavigationMenuRoot defaultValue="three">
                          <ul hamurNavigationMenuList>
                            <li hamurNavigationMenuItem value="three">
                              <button hamurNavigationMenuTrigger data-testid="t3">Three</button>
                              <div hamurNavigationMenuContent data-testid="content3">
                                <a hamurNavigationMenuLink href="#c" data-testid="c">C</a>
                              </div>
                            </li>
                          </ul>
                          <div hamurNavigationMenuViewport></div>
                        </div>
                      </div>
                    </li>
                    <li hamurNavigationMenuItem value="two-b">
                      <button hamurNavigationMenuTrigger data-testid="t2b">Two B</button>
                      <div hamurNavigationMenuContent>
                        <a hamurNavigationMenuLink href="#bb">BB</a>
                      </div>
                    </li>
                  </ul>
                  <div hamurNavigationMenuViewport></div>
                </div>
              </div>
            </li>
          </ul>
          <ng-template hamurNavigationMenuPortal>
            <div hamurNavigationMenuPositioner>
              <nav hamurNavigationMenuPopup><div hamurNavigationMenuViewport></div></nav>
            </div>
          </ng-template>
        </nav>
      `,
    })
    class Host {}
    const { user } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('content3')).toBeInTheDocument())
    screen.getByTestId('a').focus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByTestId('t2')).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByTestId('t2b')).toHaveFocus()
    await user.keyboard('{ArrowUp}')
    await user.keyboard('{ArrowUp}')
    expect(screen.getByTestId('a')).toHaveFocus()
    screen.getByTestId('b').focus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByTestId('t3')).toHaveFocus()
  })
})

describe('NavigationMenu in a browser', () => {
  const POSITIONING = `
    <nav hamurNavigationMenuRoot [delay]="0" ROOT_ATTRS>
      <ul hamurNavigationMenuList data-testid="list" style="display: flex; gap: 100px">
        <li hamurNavigationMenuItem value="one">
          <button hamurNavigationMenuTrigger data-testid="t1">Overview</button>
          <div hamurNavigationMenuContent><a hamurNavigationMenuLink href="#a">Overview Link</a></div>
        </li>
        <li hamurNavigationMenuItem value="two">
          <button hamurNavigationMenuTrigger data-testid="t2">Handbook</button>
          <div hamurNavigationMenuContent><a hamurNavigationMenuLink href="#b">Handbook Link</a></div>
        </li>
      </ul>
      <ng-template hamurNavigationMenuPortal>
        <div hamurNavigationMenuPositioner data-testid="positioner">
          <nav hamurNavigationMenuPopup><div hamurNavigationMenuViewport></div></nav>
        </div>
      </ng-template>
    </nav>
  `

  it.skipIf(isJSDOM)('moves the positioner to the trigger that is hovered', async () => {
    class Host {}
    Component({
      imports: [NavigationMenu],
      template: POSITIONING.replace('ROOT_ATTRS', ''),
    })(Host)
    const { user } = await render(Host)
    const pointer = user.setup({ pointerEventsCheck: 0 })
    await pointer.pointer([{ target: screen.getByTestId('t1') }])
    await waitFor(() => expect(screen.getByText('Overview Link')).toBeVisible())
    const positioner = screen.getByTestId('positioner')
    const firstLeft = positioner.getBoundingClientRect().left
    await pointer.pointer([{ target: screen.getByTestId('t2'), releasePrevious: true }])
    await waitFor(() => expect(screen.getByText('Handbook Link')).toBeVisible())
    await waitFor(() =>
      expect(Math.abs(positioner.getBoundingClientRect().left - firstLeft)).toBeGreaterThan(20),
    )
  })

  it.skipIf(isJSDOM)('locks the list while a controlled hover-opened item is open', async () => {
    class Host {
      value = signal<string | null>(null)
    }
    Component({
      imports: [NavigationMenu],
      template: POSITIONING.replace(
        'ROOT_ATTRS',
        '[value]="value()" (valueChange)="value.set($event.value)"',
      ),
    })(Host)
    const { user, component } = await render(Host)
    const pointer = user.setup({ pointerEventsCheck: 0 })
    await pointer.pointer([{ target: screen.getByTestId('t1') }])
    await waitFor(() => expect(screen.getByText('Overview Link')).toBeVisible())
    await waitFor(() => expect(screen.getByTestId('list').style.pointerEvents).toBe('none'))
    expect(component.value()).toBe('one')
  })

  it.skipIf(isJSDOM)('does not reapply the size of a trigger that was left', async () => {
    @Component({
      imports: [NavigationMenu],
      template: `
        <style>
          .test-navigation-menu-popup {
            transition:
              width 350ms cubic-bezier(0.22, 1, 0.36, 1),
              height 350ms cubic-bezier(0.22, 1, 0.36, 1);
            width: var(--popup-width);
            height: var(--popup-height);
          }
        </style>
        <nav hamurNavigationMenuRoot>
          <ul hamurNavigationMenuList style="display: flex">
            <li hamurNavigationMenuItem value="product">
              <button hamurNavigationMenuTrigger>Product</button>
              <div hamurNavigationMenuContent>
                <div style="width: 700px; height: 420px">Product panel</div>
              </div>
            </li>
            <li hamurNavigationMenuItem value="solutions">
              <button hamurNavigationMenuTrigger>Solutions</button>
              <div hamurNavigationMenuContent>
                <div style="width: 500px; height: 320px">Solutions panel</div>
              </div>
            </li>
          </ul>
          <ng-template hamurNavigationMenuPortal>
            <div hamurNavigationMenuPositioner>
              <nav
                hamurNavigationMenuPopup
                data-testid="popup-root"
                class="test-navigation-menu-popup"
              >
                <div hamurNavigationMenuViewport></div>
              </nav>
            </div>
          </ng-template>
        </nav>
      `,
    })
    class Host {}
    const { user } = await render(Host)
    const pointer = user.setup({ pointerEventsCheck: 0 })
    await pointer.hover(screen.getByRole('button', { name: 'Product' }))
    const popupRoot = await screen.findByTestId('popup-root')
    const calls: string[] = []
    const original = popupRoot.style.setProperty.bind(popupRoot.style)
    popupRoot.style.setProperty = (property: string, value: string | null, priority?: string) => {
      if (property === '--popup-width') {
        calls.push(`${value}`)
      }
      original(property, value, priority)
    }
    const positioner = popupRoot.parentElement as HTMLElement
    await waitFor(() =>
      expect(positioner.style.getPropertyValue('--positioner-width')).toBe('700px'),
    )
    calls.length = 0
    await pointer.hover(screen.getByRole('button', { name: 'Solutions' }))
    await waitFor(() => expect(screen.getByText('Solutions panel')).toBeVisible())
    await waitFor(() => expect(calls).toContain('500px'))
    await waitFor(() => expect(popupRoot.style.getPropertyValue('--popup-width')).toBe('auto'))
    expect(calls.slice(calls.indexOf('500px') + 1)).not.toContain('700px')
  })
})
