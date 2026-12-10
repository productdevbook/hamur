import { Component, Injector, runInInjectionContext } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { Menu } from '../src/menu'
import { Menubar, injectMenubarContext } from '../src/menubar'
import { act, fireEvent, isJSDOM, render, screen, waitFor } from './helpers'

const menu = (name: string, item: string) => `
  <ng-container hamurMenuRoot>
    <button hamurMenuTrigger data-testid="${name}-trigger">${name}</button>
    <ng-template hamurMenuPortal>
      <div hamurMenuPositioner data-testid="${name}-menu">
        <div hamurMenuPopup>
          <div hamurMenuItem data-testid="${name}-item">${item}</div>
        </div>
      </div>
    </ng-template>
  </ng-container>
`

function create(attrs = '') {
  class Host {}
  Component({
    imports: [Menu, Menubar],
    template: `<div hamurMenubar ${attrs}>
      ${menu('file', 'Open')}${menu('edit', 'Copy')}${menu('view', 'Zoom')}
    </div>`,
  })(Host)
  return Host
}

describe('Menubar smoke', () => {
  it('throws when the menubar context is missing', () => {
    const injector = Injector.create({ providers: [] })
    expect(() => runInInjectionContext(injector, () => injectMenubarContext())).toThrow(
      'Base UI: MenubarContext is missing.',
    )
    expect(runInInjectionContext(injector, () => injectMenubarContext(true))).toBe(undefined)
  })

  it('moves the roving tab stop with the arrow keys and Home/End', async () => {
    const { user } = await render(create())
    const file = screen.getByTestId('file-trigger')
    const edit = screen.getByTestId('edit-trigger')
    const view = screen.getByTestId('view-trigger')
    expect(screen.getByRole('menubar')).toHaveAttribute('aria-orientation', 'horizontal')
    expect(file).toHaveAttribute('role', 'menuitem')
    expect(file).toHaveAttribute('tabindex', '0')
    expect(edit).toHaveAttribute('tabindex', '-1')

    await act(() => file.focus())
    await user.keyboard('{ArrowRight}')
    await waitFor(() => expect(edit).toHaveFocus())
    expect(edit).toHaveAttribute('tabindex', '0')
    await user.keyboard('{End}')
    await waitFor(() => expect(view).toHaveFocus())
    await user.keyboard('{ArrowRight}')
    await waitFor(() => expect(file).toHaveFocus())
    expect(screen.queryByRole('menu')).toBe(null)
  })

  it('hands an open menu to the next trigger with ArrowRight', async () => {
    const { user } = await render(create())
    const file = screen.getByTestId('file-trigger')
    await act(() => file.focus())
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByTestId('file-item')).toHaveFocus())
    expect(screen.getByRole('menubar')).toHaveAttribute('data-has-submenu-open')

    await user.keyboard('{ArrowRight}')
    await waitFor(() => expect(screen.queryByTestId('file-menu')).toBe(null))
    await waitFor(() => expect(screen.queryByTestId('edit-menu')).not.toBe(null))
  })
})

describe('Menubar smoke: closing', () => {
  it('closes the tree on an outside touch press after opening a submenu', async () => {
    @Component({
      imports: [Menu, Menubar],
      template: `<div>
        <div hamurMenubar>
          <ng-container hamurMenuRoot>
            <button hamurMenuTrigger data-testid="file-trigger">File</button>
            <ng-template hamurMenuPortal>
              <div hamurMenuPositioner data-testid="file-menu">
                <div hamurMenuPopup>
                  <div hamurMenuItem>Open</div>
                  <ng-container
                    hamurMenuSubmenuRoot
                    (openChange)="submenuChanges.push($event.open)"
                  >
                    <div hamurMenuSubmenuTrigger data-testid="share-trigger">Share</div>
                    <ng-template hamurMenuPortal>
                      <div hamurMenuPositioner data-testid="share-menu">
                        <div hamurMenuPopup><div hamurMenuItem>Email</div></div>
                      </div>
                    </ng-template>
                  </ng-container>
                </div>
              </div>
            </ng-template>
          </ng-container>
        </div>
        <button data-testid="outside">Outside</button>
      </div>`,
    })
    class Host {
      submenuChanges: boolean[] = []
    }
    const { component } = await render(Host)
    const press = async (element: HTMLElement) => {
      await fireEvent.pointerDown(element, { pointerType: 'touch' })
      await fireEvent.mouseDown(element)
    }
    await press(screen.getByTestId('file-trigger'))
    await press(await screen.findByTestId('share-trigger'))
    await screen.findByTestId('share-menu')
    expect(screen.getByRole('menubar')).toHaveAttribute('data-has-submenu-open')

    await press(screen.getByTestId('outside'))
    await waitFor(() => expect(screen.queryByTestId('file-menu')).toBe(null))
    // The submenu is destroyed with its parent and still reports the close.
    expect(component.submenuChanges).toEqual([true, false])
    expect(screen.getByRole('menubar')).not.toHaveAttribute('data-has-submenu-open')
  })
})

describe('Menubar smoke: payload', () => {
  @Component({
    imports: [Menu, Menubar],
    template: `<div hamurMenubar style="display: flex">
      <ng-container hamurMenuRoot #menu="hamurMenuRoot">
        @for (def of menus; track def.name) {
          <button hamurMenuTrigger [payload]="def" [attr.data-testid]="def.name + '-trigger'">
            {{ def.name }}
          </button>
        }
        <ng-template hamurMenuPortal>
          <div hamurMenuPositioner [attr.data-testid]="payloadOf(menu.payload())?.name + '-menu'">
            <div hamurMenuPopup>
              @for (item of payloadOf(menu.payload())?.items ?? []; track $index) {
                <div hamurMenuItem [attr.data-testid]="item">{{ item }}</div>
              }
              <ng-container hamurMenuSubmenuRoot>
                <div
                  hamurMenuSubmenuTrigger
                  [attr.data-testid]="payloadOf(menu.payload())?.name + '-sub-trigger'"
                >
                  More
                </div>
                <ng-template hamurMenuPortal>
                  <div
                    hamurMenuPositioner
                    [attr.data-testid]="payloadOf(menu.payload())?.name + '-sub-menu'"
                  >
                    <div hamurMenuPopup>
                      <div hamurMenuItem [closeOnClick]="false" data-testid="sub-item">
                        Keep open
                      </div>
                    </div>
                  </div>
                </ng-template>
              </ng-container>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>`,
  })
  class PayloadHost {
    payloadOf = (payload: unknown) => payload as { name: string; items: string[] } | undefined
    menus = [
      { name: 'file', items: ['open', 'save'] },
      { name: 'edit', items: ['copy'] },
      { name: 'view', items: ['zoom-in', 'zoom-out'] },
    ]
  }

  it.skipIf(isJSDOM)('reopens a payload menu by click after a hover hand-off (mui/base-ui#2222)', async () => {
    await render(PayloadHost)
    const { userEvent: user } = await import('vitest/browser')
    const file = screen.getByTestId('file-trigger')
    const edit = screen.getByTestId('edit-trigger')
    await user.click(file)
    await waitFor(() => expect(screen.queryByTestId('file-menu')).not.toBe(null))
    await waitFor(() =>
      expect(screen.getByRole('menubar')).toHaveAttribute('data-has-submenu-open'),
    )
    await user.hover(edit)
    await waitFor(() => expect(screen.queryByTestId('edit-menu')).not.toBe(null))
    await user.click(edit)
    await waitFor(() => expect(screen.queryByTestId('edit-menu')).toBe(null))
    await waitFor(() =>
      expect(screen.getByRole('menubar')).not.toHaveAttribute('data-has-submenu-open'),
    )
    await user.click(file)
    await waitFor(() => expect(screen.queryByTestId('file-menu')).not.toBe(null))
    await user.hover(edit)
    await waitFor(() => expect(screen.queryByTestId('edit-menu')).not.toBe(null))
  })

  it.skipIf(isJSDOM)(
    'keeps a nested menu open on a closeOnClick=false item after a hover hand-off (mui/base-ui#2092)',
    async () => {
      await render(PayloadHost)
      const { userEvent: user } = await import('vitest/browser')
      await user.click(screen.getByTestId('file-trigger'), { delay: 30 })
      await screen.findByTestId('file-menu')
      await user.hover(screen.getByTestId('view-trigger'))
      await screen.findByTestId('view-menu')
      // The payload content replaced the items in place.
      await waitFor(() => expect(screen.queryByTestId('zoom-out')).not.toBe(null))
      expect(screen.queryByTestId('open')).toBe(null)

      await user.hover(screen.getByTestId('view-sub-trigger'))
      await screen.findByTestId('view-sub-menu')
      await user.click(screen.getByTestId('sub-item'), { delay: 30 })
      await waitFor(() => expect(screen.queryByTestId('view-sub-menu')).not.toBe(null))
      expect(screen.getByTestId('view-menu')).toBeInTheDocument()
    },
  )
})
