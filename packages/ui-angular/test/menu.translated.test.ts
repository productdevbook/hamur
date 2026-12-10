/**
 * Upstream Menu tests the neutral run cannot execute (listed in `neutral/divergences.ts`), by hand,
 * with the same assertions. A test here reads what a React hook, a render prop or a React event
 * exposes through the Angular equivalent.
 */
import { Component, signal } from '@angular/core'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ContextMenu } from '../src/context-menu'
import { Menu } from '../src/menu'
import type { MenuItemHighlightedEvent } from '../src/menu'
import { DROPDOWN_COLLISION_AVOIDANCE } from '@hamur/ui-dom/popups/constants'
import { fireEvent, render, screen, waitFor } from './helpers'

const positioningSpy = vi.hoisted(() => vi.fn())

vi.mock('@hamur/ui-dom/popups/menuPositioner', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@hamur/ui-dom/popups/menuPositioner')>()
  return {
    ...actual,
    resolveMenuPositioning: (...args: Parameters<typeof actual.resolveMenuPositioning>) => {
      const resolved = actual.resolveMenuPositioning(...args)
      positioningSpy(resolved)
      return resolved
    },
  }
})

const anchoredSpy = vi.hoisted(
  () => [] as (() => { floating: unknown; lazyFlip?: unknown; collisionAvoidance?: unknown })[],
)

vi.mock('@hamur/ui-dom/popups/anchoredPosition', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@hamur/ui-dom/popups/anchoredPosition')>()
  class SpiedAnchoredPosition extends actual.AnchoredPosition {
    constructor(...args: ConstructorParameters<typeof actual.AnchoredPosition>) {
      super(...args)
      anchoredSpy.push(args[0] as never)
    }
  }
  return { ...actual, AnchoredPosition: SpiedAnchoredPosition }
})

const lastPositioningParams = () => positioningSpy.mock.lastCall?.[0]
const placedWith = (testId: string) => {
  const element = document.querySelector(`[data-testid="${testId}"]`)
  const placed = anchoredSpy.map((getParams) => getParams()).filter((p) => p.floating === element)
  expect(placed.length).toBeGreaterThan(0)
  return placed[placed.length - 1]
}
const lazyFlipOf = (testId: string) => placedWith(testId).lazyFlip

const SUBMENU_TEMPLATE = `
  <ng-container hamurMenuRoot [defaultOpen]="true" [modal]="false">
    <button hamurMenuTrigger>Actions</button>
    <ng-template hamurMenuPortal>
      <div hamurMenuPositioner>
        <div hamurMenuPopup>
          <ng-container hamurMenuSubmenuRoot [defaultOpen]="true">
            <div hamurMenuSubmenuTrigger>More</div>
            <ng-template hamurMenuPortal>
              <div hamurMenuPositioner data-testid="submenu-positioner" [collisionAvoidance]="collisionAvoidance">
                <div hamurMenuPopup></div>
              </div>
            </ng-template>
          </ng-container>
        </div>
      </div>
    </ng-template>
  </ng-container>
`

describe('Menu, upstream tests translated by hand', () => {
  beforeEach(() => {
    positioningSpy.mockClear()
  })

  describe('Menu.Positioner', () => {
    it('uses the popup default for a submenu', async () => {
      @Component({ imports: [Menu], template: SUBMENU_TEMPLATE })
      class Host {
        collisionAvoidance = undefined
      }
      await render(Host)
      await screen.findByTestId('submenu-positioner')
      expect(placedWith('submenu-positioner').collisionAvoidance).toEqual({
        fallbackAxisSide: 'end',
      })
    })

    it('uses the collisionAvoidance prop over the default', async () => {
      const collisionAvoidance = { side: 'none', align: 'none' } as const
      @Component({ imports: [Menu], template: SUBMENU_TEMPLATE })
      class Host {
        collisionAvoidance = collisionAvoidance
      }
      await render(Host)
      await screen.findByTestId('submenu-positioner')
      expect(placedWith('submenu-positioner').collisionAvoidance).toBe(collisionAvoidance)
    })
  })

  describe('lazy flipping', () => {
    it('locks the flipped placement for a filter menu', async () => {
      @Component({
        imports: [Menu],
        template: `
          <ng-container hamurMenuFilterProvider>
            <ng-container hamurMenuRoot [defaultOpen]="true">
              <button hamurMenuTrigger>Actions</button>
              <ng-template hamurMenuPortal>
                <div hamurMenuPositioner data-testid="positioner">
                  <div hamurMenuPopup><input hamurMenuInput aria-label="Filter" /></div>
                </div>
              </ng-template>
            </ng-container>
          </ng-container>
        `,
      })
      class Host {}
      await render(Host)
      await screen.findByTestId('positioner')
      expect(lazyFlipOf('positioner')).toBe('placement')
    })

    it('leaves lazy flipping off for a plain menu', async () => {
      @Component({
        imports: [Menu],
        template: `
          <ng-container hamurMenuRoot [defaultOpen]="true">
            <button hamurMenuTrigger>Actions</button>
            <ng-template hamurMenuPortal>
              <div hamurMenuPositioner data-testid="positioner"><div hamurMenuPopup></div></div>
            </ng-template>
          </ng-container>
        `,
      })
      class Host {}
      await render(Host)
      await screen.findByTestId('positioner')
      expect(lazyFlipOf('positioner')).toBe(false)
    })
  })

  describe('ContextMenu.Positioner', () => {
    // Upstream filters the spy calls by positioner; each host here has one, or the last is the one.
    const contextMenuHost = (positioner: string, popup = '<div hamurMenuPopup>Popup</div>') => {
      class Host {}
      Component({
        imports: [ContextMenu],
        template: `
          <ng-container hamurContextMenuRoot [open]="true">
            <ng-template hamurMenuPortal [keepMounted]="true">
              <div hamurMenuPositioner data-testid="positioner" ${positioner}>${popup}</div>
            </ng-template>
          </ng-container>
        `,
      })(Host)
      return Host
    }

    it('uses the dropdown default for a context menu', async () => {
      await render(contextMenuHost(''))
      await screen.findByTestId('positioner')
      expect(lastPositioningParams().collisionAvoidance).toEqual(DROPDOWN_COLLISION_AVOIDANCE)
    })

    it('uses the layout viewport for a root context menu', async () => {
      await render(contextMenuHost(''))
      await screen.findByTestId('positioner')
      expect(lastPositioningParams().shift).toEqual({
        crossAxis: true,
        rootBoundary: 'layoutViewport',
      })
    })

    it('disables cross-axis shifting when side collision avoidance is flip', async () => {
      await render(contextMenuHost(`[collisionAvoidance]="{ side: 'flip' }"`))
      await screen.findByTestId('positioner')
      expect(lastPositioningParams().shift).toEqual({
        crossAxis: false,
        rootBoundary: 'layoutViewport',
      })
    })

    it('preserves explicit context-menu placement and offsets', async () => {
      await render(
        contextMenuHost(`side="right" align="center" [sideOffset]="11" [alignOffset]="13"`),
      )
      await screen.findByTestId('positioner')
      expect(lastPositioningParams()).toMatchObject({
        side: 'right',
        align: 'center',
        sideOffset: 11,
        alignOffset: 13,
      })
    })

    it('uses the visual viewport for a context menu submenu', async () => {
      @Component({
        imports: [ContextMenu],
        template: `
          <ng-container hamurContextMenuRoot [open]="true">
            <ng-container hamurMenuSubmenuRoot [defaultOpen]="true">
              <ng-template hamurMenuPortal>
                <div hamurMenuPositioner data-testid="positioner">
                  <div hamurMenuPopup>Popup</div>
                </div>
              </ng-template>
            </ng-container>
          </ng-container>
        `,
      })
      class Host {}
      await render(Host)
      await screen.findByTestId('positioner')
      expect(positioningSpy).toHaveBeenCalled()
      expect(lastPositioningParams().shift).toBe(undefined)
    })
  })

  describe('disabled items', () => {
    // Upstream also asserts that the consumer's handlers do not run: see `consumerHandlers`.
    it('does not activate a disabled item from the keyboard', async () => {
      const onOpenChange = vi.fn()
      @Component({
        imports: [Menu],
        template: `
          <ng-container hamurMenuRoot [open]="true" (openChange)="onOpenChange($event)">
            <ng-template hamurMenuPortal>
              <div hamurMenuPositioner>
                <div hamurMenuPopup>
                  <div hamurMenuItem disabled data-testid="item">Item</div>
                </div>
              </div>
            </ng-template>
          </ng-container>
        `,
      })
      class Host {
        onOpenChange = onOpenChange
      }
      await render(Host)
      const item = await screen.findByTestId('item')
      item.focus()
      await fireEvent.keyDown(item, { key: 'Enter' })
      await fireEvent.keyUp(item, { key: 'Enter' })
      await fireEvent.keyDown(item, { key: ' ' })
      await fireEvent.keyUp(item, { key: ' ' })
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('does not close or activate items when controlled open and the root is disabled', async () => {
      const onOpenChange = vi.fn()
      @Component({
        imports: [Menu],
        template: `
          <ng-container hamurMenuRoot [open]="true" disabled (openChange)="onOpenChange($event)">
            <ng-template hamurMenuPortal>
              <div hamurMenuPositioner>
                <div hamurMenuPopup><div hamurMenuItem data-testid="item">Item</div></div>
              </div>
            </ng-template>
          </ng-container>
        `,
      })
      class Host {
        onOpenChange = onOpenChange
      }
      const { user } = await render(Host)
      await user.click(await screen.findByTestId('item'))
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('skips a natively disabled item during keyboard navigation', async () => {
      @Component({
        imports: [Menu],
        template: `
          <ng-container hamurMenuRoot [open]="true">
            <ng-template hamurMenuPortal>
              <div hamurMenuPositioner>
                <div hamurMenuPopup>
                  <div hamurMenuItem data-testid="one">1</div>
                  <button hamurMenuItem nativeButton type="button" [attr.disabled]="''">2</button>
                  <div hamurMenuItem data-testid="three">3</div>
                </div>
              </div>
            </ng-template>
          </ng-container>
        `,
      })
      class Host {}
      const { user } = await render(Host)
      const first = await screen.findByTestId('one')
      const last = screen.getByTestId('three')
      first.focus()
      await user.keyboard('{ArrowDown}')
      await waitFor(() => expect(last).toHaveFocus())
      await user.keyboard('{ArrowUp}')
      await waitFor(() => expect(first).toHaveFocus())
    })
  })

  it('highlights the first item when the items render a microtask after a keyboard opening', async () => {
    @Component({
      imports: [Menu],
      template: `
        <ng-container hamurMenuRoot (openChange)="onOpenChange()">
          <button hamurMenuTrigger data-testid="trigger">Open</button>
          <ng-template hamurMenuPortal>
            <div hamurMenuPositioner>
              <div hamurMenuPopup>
                @if (ready()) {
                  <div hamurMenuItem data-testid="one">One</div>
                  <div hamurMenuItem>Two</div>
                }
              </div>
            </div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {
      ready = signal(false)
      onOpenChange = () => queueMicrotask(() => this.ready.set(true))
    }
    const { user } = await render(Host)
    screen.getByTestId('trigger').focus()
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(screen.getByTestId('one')).toHaveFocus())
  })

  it('passes the native event of a pointer leaving a highlighted item', async () => {
    const onItemHighlighted = vi.fn()
    @Component({
      imports: [Menu],
      template: `
        <ng-container
          hamurMenuRoot
          [defaultOpen]="true"
          [modal]="false"
          (itemHighlighted)="highlighted($event)"
        >
          <button hamurMenuTrigger>Open</button>
          <ng-template hamurMenuPortal>
            <div hamurMenuPositioner>
              <div hamurMenuPopup><div hamurMenuItem data-testid="item">One</div></div>
            </div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {
      highlighted = (event: MenuItemHighlightedEvent) =>
        onItemHighlighted(event.item, event.details)
    }
    await render(Host)
    const item = await screen.findByTestId('item')
    await fireEvent.mouseMove(item)
    await waitFor(() => expect(onItemHighlighted).toHaveBeenLastCalledWith(item, expect.anything()))
    const leave = new MouseEvent('pointerout', { bubbles: true, relatedTarget: document.body })
    await fireEvent(item, leave)
    await waitFor(() =>
      expect(onItemHighlighted).toHaveBeenLastCalledWith(
        undefined,
        expect.objectContaining({ reason: 'pointer', event: leave }),
      ),
    )
  })

  it('removes the hover mouseup listener when unmounted before mouseup', async () => {
    const addEventListenerSpy = vi.spyOn(document, 'addEventListener')
    const removeEventListenerSpy = vi.spyOn(document, 'removeEventListener')
    @Component({
      imports: [Menu],
      template: `
        <ng-container hamurMenuRoot>
          <button hamurMenuTrigger [delay]="0" openOnHover data-testid="trigger">Open</button>
          <ng-template hamurMenuPortal>
            <div hamurMenuPositioner><div hamurMenuPopup data-testid="popup"></div></div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {}
    const { user, unmount } = await render(Host)
    addEventListenerSpy.mockClear()
    await user.hover(screen.getByTestId('trigger'))
    await screen.findByTestId('popup')
    // Upstream takes the first `mouseup` listener; here the root's dismiss listener comes first.
    const mouseUpListener = addEventListenerSpy.mock.calls.find(
      (call) => call[0] === 'mouseup' && (call[2] as AddEventListenerOptions)?.once,
    )?.[1]
    expect(mouseUpListener).toBeTypeOf('function')
    unmount()
    expect(removeEventListenerSpy).toHaveBeenCalledWith('mouseup', mouseUpListener)
    addEventListenerSpy.mockRestore()
    removeEventListenerSpy.mockRestore()
  })
})
