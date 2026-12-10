import { Component, signal } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { DirectionProvider } from '../src/direction-provider'
import { Menu } from '../src/menu'
import { Menubar, injectMenubarContext } from '../src/menubar'
import type { MenubarContextValue } from '../src/menubar'
import { act, render, screen, waitFor } from './helpers'

const menu = (name: string, extra = '') => `
  <ng-container hamurMenuRoot>
    <button hamurMenuTrigger ${extra} data-testid="${name}-trigger">${name}</button>
    <ng-template hamurMenuPortal>
      <div hamurMenuPositioner data-testid="${name}-menu">
        <div hamurMenuPopup data-testid="${name}-popup">
          <div hamurMenuItem data-testid="${name}-item">Item</div>
        </div>
      </div>
    </ng-template>
  </ng-container>
`

describe('Menubar idioms', () => {
  it('exposes the state through exportAs and applies className and styleFn', async () => {
    class Host {
      cls = (state: { orientation: string; modal: boolean }) =>
        `o-${state.orientation} m-${state.modal}`
      style = (state: { orientation: string }) => ({ '--o': state.orientation })
    }
    Component({
      imports: [Menu, Menubar],
      template: `<div
        hamurMenubar
        #m="hamurMenubar"
        [modal]="false"
        orientation="vertical"
        class="own"
        [className]="cls"
        [styleFn]="style"
        data-testid="root"
      >
        <span data-testid="state"
          >{{ m.state().orientation }}|{{ m.state().modal }}|{{ m.state().hasSubmenuOpen }}</span
        >
        ${menu('file')}
      </div>`,
    })(Host)
    const { user } = await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('role', 'menubar')
    expect(root).toHaveAttribute('aria-orientation', 'vertical')
    expect(root).toHaveAttribute('data-orientation', 'vertical')
    expect(root).not.toHaveAttribute('data-modal')
    expect(root).not.toHaveAttribute('data-has-submenu-open')
    expect(root).toHaveClass('own', 'o-vertical', 'm-false')
    expect(root.style.getPropertyValue('--o')).toBe('vertical')
    expect(screen.getByTestId('state')).toHaveTextContent('vertical|false|false')

    await user.click(screen.getByTestId('file-trigger'))
    await waitFor(() => expect(root).toHaveAttribute('data-has-submenu-open'))
    expect(screen.getByTestId('state')).toHaveTextContent('vertical|false|true')
  })

  it('marks a modal menubar and names the menubar element for its popups', async () => {
    class Host {}
    Component({
      imports: [Menu, Menubar],
      template: `<div hamurMenubar id="bar" data-testid="root">${menu('file')}</div>`,
    })(Host)
    const { user } = await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('data-modal')
    expect(root).toHaveAttribute('id', 'bar')
    await user.click(screen.getByTestId('file-trigger'))
    await waitFor(() => expect(screen.getByTestId('file-popup')).toBeInTheDocument())
    expect(screen.getByTestId('file-popup')).toHaveAttribute('data-rootownerid', 'bar')
  })

  it('generates an id when none is given', async () => {
    class Host {}
    Component({
      imports: [Menu, Menubar],
      template: `<div hamurMenubar data-testid="root">${menu('file')}</div>`,
    })(Host)
    await render(Host)
    expect(screen.getByTestId('root').id).toMatch(/^base-ui-/)
  })

  it('gives the triggers the menuitem role and the roving tab stop', async () => {
    class Host {}
    Component({
      imports: [Menu, Menubar],
      template: `<div hamurMenubar>${menu('file')}${menu('edit')}${menu('view')}</div>`,
    })(Host)
    const { user } = await render(Host)
    const file = screen.getByTestId('file-trigger')
    const edit = screen.getByTestId('edit-trigger')
    const view = screen.getByTestId('view-trigger')
    for (const trigger of [file, edit, view]) expect(trigger).toHaveAttribute('role', 'menuitem')
    expect(file).toHaveAttribute('tabindex', '0')
    expect(edit).toHaveAttribute('tabindex', '-1')
    await user.tab()
    expect(file).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(view).toHaveFocus()
    expect(view).toHaveAttribute('tabindex', '0')
    expect(file).toHaveAttribute('tabindex', '-1')
    await user.keyboard('{Home}')
    expect(file).toHaveFocus()
  })

  it('stops at the ends when loopFocus is false', async () => {
    class Host {}
    Component({
      imports: [Menu, Menubar],
      template: `<div hamurMenubar [loopFocus]="false">${menu('file')}${menu('edit')}</div>`,
    })(Host)
    const { user } = await render(Host)
    await user.tab()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByTestId('file-trigger')).toHaveFocus()
    await user.keyboard('{End}')
    expect(screen.getByTestId('edit-trigger')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('edit-trigger')).toHaveFocus()
  })

  it('moves with the vertical arrows in a vertical menubar', async () => {
    class Host {}
    Component({
      imports: [Menu, Menubar],
      template: `<div hamurMenubar orientation="vertical">${menu('file')}${menu('edit')}</div>`,
    })(Host)
    const { user } = await render(Host)
    await user.tab()
    expect(screen.getByTestId('file-trigger')).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByTestId('edit-trigger')).toHaveFocus()
  })

  it('reverses the horizontal arrows in a right-to-left direction', async () => {
    class Host {}
    Component({
      imports: [Menu, Menubar, DirectionProvider],
      template: `<div hamurDirectionProvider direction="rtl">
        <div hamurMenubar>${menu('file')}${menu('edit')}</div>
      </div>`,
    })(Host)
    const { user } = await render(Host)
    await user.tab()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByTestId('edit-trigger')).toHaveFocus()
  })

  it('disables every trigger when the menubar is disabled', async () => {
    class Host {}
    Component({
      imports: [Menu, Menubar],
      template: `<div hamurMenubar disabled>${menu('file')}${menu('edit')}</div>`,
    })(Host)
    const { user } = await render(Host)
    const file = screen.getByTestId('file-trigger')
    expect(file).toHaveAttribute('data-disabled')
    await user.click(file)
    expect(screen.queryByTestId('file-menu')).toBe(null)
  })

  it('skips a disabled trigger with the arrows', async () => {
    class Host {}
    Component({
      imports: [Menu, Menubar],
      template: `<div hamurMenubar>
        ${menu('file')}${menu('edit', '[disabled]="true"')}${menu('view')}
      </div>`,
    })(Host)
    const { user } = await render(Host)
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('view-trigger')).toHaveFocus()
  })

  it('opens the next menu on hover while one is open and ArrowRight hands off', async () => {
    class Host {}
    Component({
      imports: [Menu, Menubar],
      template: `<div hamurMenubar>${menu('file')}${menu('edit')}</div>`,
    })(Host)
    const { user } = await render(Host)
    await act(() => screen.getByTestId('file-trigger').focus())
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByTestId('file-item')).toHaveFocus())
    await user.keyboard('{ArrowRight}')
    await waitFor(() => expect(screen.queryByTestId('edit-menu')).not.toBe(null))
    expect(screen.queryByTestId('file-menu')).toBe(null)
  })

  it('registers a trigger added later and forgets one removed', async () => {
    class Host {
      extra = signal(false)
    }
    Component({
      imports: [Menu, Menubar],
      template: `<div hamurMenubar>
        ${menu('file')}
        @if (extra()) {
          ${menu('edit')}
        }
        ${menu('view')}
      </div>`,
    })(Host)
    const { user, component } = await render(Host)
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('view-trigger')).toHaveFocus()
    component.extra.set(true)
    await waitFor(() => expect(screen.queryByTestId('edit-trigger')).not.toBe(null))
    await user.keyboard('{Home}{ArrowRight}')
    expect(screen.getByTestId('edit-trigger')).toHaveFocus()
    component.extra.set(false)
    await waitFor(() => expect(screen.queryByTestId('edit-trigger')).toBe(null))
    await act(() => screen.getByTestId('file-trigger').focus())
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('view-trigger')).toHaveFocus()
  })

  it('gives the components inside the menubar its context', async () => {
    @Component({
      selector: 'menubar-context-reader',
      template: `{{ read() }}`,
    })
    class Reader {
      context: MenubarContextValue = injectMenubarContext()
      read() {
        return `${this.context.orientation}|${this.context.modal}|${this.context.disabled}|${this.context.hasSubmenuOpen}`
      }
    }
    @Component({
      imports: [Menu, Menubar, Reader],
      template: `<div hamurMenubar orientation="vertical" disabled data-testid="root">
        <menubar-context-reader data-testid="reader" />
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('reader')).toHaveTextContent('vertical|true|true|false')
  })
})
