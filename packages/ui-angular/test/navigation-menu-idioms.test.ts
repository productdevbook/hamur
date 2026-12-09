import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { NavigationMenu } from '../src/navigation-menu'
import type {
  NavigationMenuRootActions,
  NavigationMenuValueChangeEvent,
} from '../src/navigation-menu'
import { fireEvent, render, screen, waitFor } from './helpers'

const PORTAL = `
  <ng-template hamurNavigationMenuPortal>
    <div hamurNavigationMenuBackdrop data-testid="backdrop"></div>
    <div hamurNavigationMenuPositioner data-testid="positioner">
      <nav hamurNavigationMenuPopup data-testid="popup">
        <div hamurNavigationMenuArrow data-testid="arrow"></div>
        <div hamurNavigationMenuViewport data-testid="viewport"></div>
      </nav>
    </div>
  </ng-template>
`

const items = (extra = '') => `
  <ul hamurNavigationMenuList data-testid="list">
    <li hamurNavigationMenuItem value="one" data-testid="item-1">
      <button hamurNavigationMenuTrigger data-testid="trigger-1" ${extra}>One
        <span hamurNavigationMenuIcon data-testid="icon"></span></button>
      <div hamurNavigationMenuContent data-testid="content-1">
        <a hamurNavigationMenuLink href="#a" data-testid="link-a">A</a>
      </div>
    </li>
    <li hamurNavigationMenuItem value="two">
      <button hamurNavigationMenuTrigger data-testid="trigger-2">Two</button>
      <div hamurNavigationMenuContent data-testid="content-2">
        <a hamurNavigationMenuLink href="#b" data-testid="link-b">B</a>
      </div>
    </li>
  </ul>
`

describe('NavigationMenu idioms', () => {
  it('applies className and styleFn with each part state, keeping the authored class', async () => {
    @Component({
      imports: [NavigationMenu],
      template: `
        <nav
          hamurNavigationMenuRoot
          defaultValue="one"
          class="own"
          data-testid="root"
          [className]="rootClass"
          [styleFn]="rootStyle"
        >
          <ul hamurNavigationMenuList data-testid="list" [className]="listClass">
            <li hamurNavigationMenuItem value="one" data-testid="item" className="item-x">
              <button
                hamurNavigationMenuTrigger
                data-testid="trigger"
                [className]="triggerClass"
                [styleFn]="triggerStyle"
              >
                One
                <span hamurNavigationMenuIcon data-testid="icon" [className]="iconClass"></span>
              </button>
              <div hamurNavigationMenuContent data-testid="content" [className]="contentClass">
                <a
                  hamurNavigationMenuLink
                  href="#"
                  data-testid="link"
                  [active]="true"
                  [className]="linkClass"
                  >A</a
                >
              </div>
            </li>
          </ul>
          <ng-template hamurNavigationMenuPortal>
            <div
              hamurNavigationMenuPositioner
              data-testid="positioner"
              [className]="positionerClass"
            >
              <nav hamurNavigationMenuPopup data-testid="popup" [className]="popupClass">
                <div hamurNavigationMenuArrow data-testid="arrow" [className]="arrowClass"></div>
                <div hamurNavigationMenuViewport data-testid="viewport"></div>
              </nav>
            </div>
          </ng-template>
        </nav>
      `,
    })
    class Host {
      rootClass = (state: { open: boolean; nested: boolean }) =>
        `root-${state.open}-${state.nested}`
      rootStyle = (state: { open: boolean }) => ({ '--root-open': String(state.open) })
      listClass = (state: { open: boolean }) => `list-${state.open}`
      triggerClass = (state: { open: boolean; disabled: boolean }) =>
        `trigger-${state.open}-${state.disabled}`
      triggerStyle = (state: { open: boolean }) => ({ '--trigger-open': String(state.open) })
      iconClass = (state: { open: boolean }) => `icon-${state.open}`
      contentClass = (state: { open: boolean; activationDirection: string | null }) =>
        `content-${state.open}-${state.activationDirection}`
      linkClass = (state: { active: boolean }) => `link-${state.active}`
      positionerClass = (state: { side: string; align: string }) =>
        `positioner-${state.side}-${state.align}`
      popupClass = (state: { open: boolean; side: string }) => `popup-${state.open}-${state.side}`
      arrowClass = (state: { uncentered: boolean }) => `arrow-${state.uncentered}`
    }
    await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    expect(screen.getByTestId('root')).toHaveClass('own', 'root-true-false')
    expect(screen.getByTestId('root').style.getPropertyValue('--root-open')).toBe('true')
    expect(screen.getByTestId('list')).toHaveClass('list-true')
    expect(screen.getByTestId('trigger')).toHaveClass('trigger-true-false')
    expect(screen.getByTestId('trigger').style.getPropertyValue('--trigger-open')).toBe('true')
    expect(screen.getByTestId('icon')).toHaveClass('icon-true')
    expect(screen.getByTestId('content')).toHaveClass('content-true-null')
    expect(screen.getByTestId('link')).toHaveClass('link-true')
    expect(screen.getByTestId('positioner')).toHaveClass('positioner-bottom-center')
    expect(screen.getByTestId('popup')).toHaveClass('popup-true-bottom')
    expect(screen.getByTestId('arrow').className).toMatch(/^arrow-/)
  })

  it('writes the open state of every part as data attributes and closes them again', async () => {
    class Host {}
    Component({
      imports: [NavigationMenu],
      template: `<nav hamurNavigationMenuRoot data-testid="root" [delay]="0" [closeDelay]="0">
        ${items()} ${PORTAL}
      </nav>`,
    })(Host)
    await render(Host)
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-open')
    expect(screen.getByTestId('list')).not.toHaveAttribute('data-open')
    expect(screen.getByTestId('trigger-1')).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByTestId('trigger-1')).toHaveAttribute('type', 'button')
    expect(screen.getByTestId('trigger-1')).not.toHaveAttribute('aria-controls')
    expect(screen.queryByTestId('popup')).toBe(null)
    await fireEvent.click(screen.getByTestId('trigger-1'))
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    expect(screen.getByTestId('root')).toHaveAttribute('data-open')
    expect(screen.getByTestId('list')).toHaveAttribute('data-open')
    expect(screen.getByTestId('trigger-1')).toHaveAttribute('data-pressed')
    expect(screen.getByTestId('trigger-1')).toHaveAttribute('data-popup-open')
    expect(screen.getByTestId('trigger-2')).not.toHaveAttribute('data-popup-open')
    expect(screen.getByTestId('content-1')).toHaveAttribute('data-open')
    expect(screen.getByTestId('positioner')).toHaveAttribute('data-open')
    expect(screen.getByTestId('popup')).toHaveAttribute('data-open')
    expect(screen.getByTestId('popup')).toHaveAttribute('tabindex', '-1')
    expect(screen.getByTestId('backdrop')).toHaveAttribute('data-open')
    expect(screen.getByTestId('arrow')).toHaveAttribute('data-side', 'bottom')
    await fireEvent.click(screen.getByTestId('trigger-1'))
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-open')
  })

  it('takes delay and closeDelay as attributes and reports the end of the close', async () => {
    const onComplete = vi.fn()
    class Host {
      done = onComplete
    }
    Component({
      imports: [NavigationMenu],
      template: `<nav
        hamurNavigationMenuRoot
        delay="0"
        closeDelay="0"
        (openChangeComplete)="done($event)"
      >
        ${items()} ${PORTAL}
      </nav>`,
    })(Host)
    await render(Host)
    const trigger = screen.getByTestId('trigger-1')
    await fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
    await fireEvent.mouseEnter(trigger)
    await fireEvent.mouseMove(trigger)
    await waitFor(() => expect(screen.getByTestId('content-1')).toBeInTheDocument())
    await fireEvent.mouseLeave(trigger)
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    await waitFor(() => expect(onComplete).toHaveBeenCalledWith(false))
  })

  it('emits valueChange with the details and holds the value of a controlled root', async () => {
    const seen: NavigationMenuValueChangeEvent[] = []
    class Host {
      value = signal<string | null>(null)
      change(event: NavigationMenuValueChangeEvent) {
        seen.push(event)
      }
    }
    Component({
      imports: [NavigationMenu],
      template: `<nav hamurNavigationMenuRoot [value]="value()" (valueChange)="change($event)">
        ${items()} ${PORTAL}
      </nav>`,
    })(Host)
    const { component } = await render(Host)
    await fireEvent.click(screen.getByTestId('trigger-1'))
    await waitFor(() => expect(seen.length).toBe(1))
    expect(seen[0]!.value).toBe('one')
    expect(seen[0]!.details.reason).toBe('trigger-press')
    expect(seen[0]!.details.trigger).toBe(screen.getByTestId('trigger-1'))
    expect(typeof seen[0]!.details.cancel).toBe('function')
    expect(typeof seen[0]!.details.preventUnmountOnClose).toBe('function')
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    component.value.set('two')
    await waitFor(() => expect(screen.getByTestId('content-2')).toBeInTheDocument())
  })

  it('does not change an uncontrolled value when valueChange is canceled', async () => {
    class Host {
      change(event: NavigationMenuValueChangeEvent) {
        event.details.cancel()
      }
    }
    Component({
      imports: [NavigationMenu],
      template: `<nav hamurNavigationMenuRoot (valueChange)="change($event)">
        ${items()} ${PORTAL}
      </nav>`,
    })(Host)
    await render(Host)
    await fireEvent.click(screen.getByTestId('trigger-1'))
    expect(screen.queryByTestId('popup')).toBe(null)
    expect(screen.getByTestId('trigger-1')).toHaveAttribute('aria-expanded', 'false')
  })

  it('keeps the popup mounted after a close that called preventUnmountOnClose until unmount', async () => {
    class Host {
      actions: { current: NavigationMenuRootActions | null } = { current: null }
      change(event: NavigationMenuValueChangeEvent) {
        if (event.value == null) event.details.preventUnmountOnClose()
      }
    }
    Component({
      imports: [NavigationMenu],
      template: `<nav
        hamurNavigationMenuRoot
        defaultValue="one"
        [actionsRef]="actions"
        (valueChange)="change($event)"
      >
        ${items()} ${PORTAL}
      </nav>`,
    })(Host)
    const { component } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    component.actions.current!.close()
    await waitFor(() =>
      expect(screen.getByTestId('trigger-1')).toHaveAttribute('aria-expanded', 'false'),
    )
    await new Promise((resolve) => setTimeout(resolve, 60))
    expect(screen.getByTestId('popup')).toBeInTheDocument()
    component.actions.current!.unmount()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('names the part elements through exportAs', async () => {
    @Component({
      imports: [NavigationMenu],
      template: `<nav hamurNavigationMenuRoot #root="hamurNavigationMenuRoot" defaultValue="one">
        <ul hamurNavigationMenuList #list="hamurNavigationMenuList">
          <li hamurNavigationMenuItem #item="hamurNavigationMenuItem" value="one">
            <button hamurNavigationMenuTrigger #trigger="hamurNavigationMenuTrigger">One</button>
            <div hamurNavigationMenuContent #content="hamurNavigationMenuContent">
              <a hamurNavigationMenuLink #link="hamurNavigationMenuLink" href="#">A</a>
            </div>
          </li>
        </ul>
        <ng-template hamurNavigationMenuPortal #portal="hamurNavigationMenuPortal">
          <div hamurNavigationMenuPositioner #positioner="hamurNavigationMenuPositioner">
            <nav hamurNavigationMenuPopup #popup="hamurNavigationMenuPopup">
              <div hamurNavigationMenuViewport #viewport="hamurNavigationMenuViewport"></div>
            </nav>
          </div>
        </ng-template>
        <span data-testid="names">{{ names(root, list, item, trigger, content, link) }}</span>
      </nav>`,
    })
    class Host {
      names(...refs: object[]) {
        return refs.map((ref) => ref.constructor.name).join(',')
      }
    }
    await render(Host)
    expect(screen.getByTestId('names')).toHaveTextContent(
      'NavigationMenuRoot,NavigationMenuList,NavigationMenuItem,NavigationMenuTrigger,NavigationMenuContent,NavigationMenuLink',
    )
  })

  it('renders a disabled trigger inert and a non-native trigger with role="button"', async () => {
    @Component({
      imports: [NavigationMenu],
      template: `<nav hamurNavigationMenuRoot [delay]="0">
        <ul hamurNavigationMenuList>
          <li hamurNavigationMenuItem value="one">
            <button hamurNavigationMenuTrigger disabled data-testid="disabled">One</button>
            <div hamurNavigationMenuContent data-testid="content-1">
              <a hamurNavigationMenuLink href="#">A</a>
            </div>
          </li>
          <li hamurNavigationMenuItem value="two">
            <span hamurNavigationMenuTrigger [nativeButton]="false" data-testid="span">Two</span>
            <div hamurNavigationMenuContent data-testid="content-2">
              <a hamurNavigationMenuLink href="#">B</a>
            </div>
          </li>
        </ul>
        ${PORTAL}
      </nav>`,
    })
    class Host {}
    await render(Host)
    const disabled = screen.getByTestId('disabled')
    expect(disabled).toHaveAttribute('data-disabled')
    expect(disabled).toHaveAttribute('aria-disabled', 'true')
    await fireEvent.click(disabled)
    expect(screen.queryByTestId('popup')).toBe(null)
    const span = screen.getByTestId('span')
    expect(span).toHaveAttribute('role', 'button')
    expect(span).not.toHaveAttribute('type')
    await fireEvent.click(span)
    await waitFor(() => expect(screen.getByTestId('content-2')).toBeInTheDocument())
  })

  it('keeps a kept-mounted content hidden in the document while it is closed', async () => {
    @Component({
      imports: [NavigationMenu],
      template: `<nav hamurNavigationMenuRoot [delay]="0">
        <ul hamurNavigationMenuList>
          <li hamurNavigationMenuItem value="one">
            <button hamurNavigationMenuTrigger data-testid="trigger-1">One</button>
            <div hamurNavigationMenuContent keepMounted data-testid="content-1">
              <a hamurNavigationMenuLink href="#" data-testid="link">A</a>
            </div>
          </li>
          <li hamurNavigationMenuItem value="two">
            <button hamurNavigationMenuTrigger data-testid="trigger-2">Two</button>
            <div hamurNavigationMenuContent data-testid="content-2">
              <a hamurNavigationMenuLink href="#">B</a>
            </div>
          </li>
        </ul>
        <ng-template hamurNavigationMenuPortal keepMounted>
          <div hamurNavigationMenuPositioner data-testid="positioner">
            <nav hamurNavigationMenuPopup data-testid="popup">
              <div hamurNavigationMenuViewport data-testid="viewport"></div>
            </nav>
          </div>
        </ng-template>
      </nav>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('content-1')).toBeInTheDocument()
    expect(screen.getByTestId('content-1')).toHaveAttribute('hidden')
    expect(screen.getByTestId('positioner')).toHaveAttribute('hidden')
    expect(screen.queryByTestId('content-2')).toBe(null)
    await fireEvent.click(screen.getByTestId('trigger-1'))
    await waitFor(() => expect(screen.getByTestId('content-1')).not.toHaveAttribute('hidden'))
    expect(screen.getByTestId('content-1')).toHaveAttribute('data-open')
    expect(screen.getByTestId('viewport')).toContainElement(screen.getByTestId('content-1'))
  })

  it('gives an item without a value a generated one and marks a link active and current', async () => {
    @Component({
      imports: [NavigationMenu],
      template: `<nav hamurNavigationMenuRoot [delay]="0">
        <ul hamurNavigationMenuList>
          <li hamurNavigationMenuItem>
            <button hamurNavigationMenuTrigger data-testid="trigger">One</button>
            <div hamurNavigationMenuContent data-testid="content">
              <a hamurNavigationMenuLink href="#" [active]="true" data-testid="link">A</a>
              <a hamurNavigationMenuLink href="#" data-testid="other">B</a>
            </div>
          </li>
        </ul>
        ${PORTAL}
      </nav>`,
    })
    class Host {}
    await render(Host)
    await fireEvent.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('content')).toBeInTheDocument())
    expect(screen.getByTestId('link')).toHaveAttribute('aria-current', 'page')
    expect(screen.getByTestId('link')).toHaveAttribute('data-active')
    expect(screen.getByTestId('other')).not.toHaveAttribute('aria-current')
    expect(screen.getByTestId('other')).not.toHaveAttribute('data-active')
  })

  it('takes the positioning inputs on the positioner', async () => {
    class Host {}
    Component({
      imports: [NavigationMenu],
      template: `<nav hamurNavigationMenuRoot defaultValue="one">
        ${items()}
        <ng-template hamurNavigationMenuPortal>
          <div
            hamurNavigationMenuPositioner
            data-testid="positioner"
            side="right"
            align="start"
            [sideOffset]="3"
          >
            <nav hamurNavigationMenuPopup><div hamurNavigationMenuViewport></div></nav>
          </div>
        </ng-template>
      </nav>`,
    })(Host)
    await render(Host)
    await waitFor(() =>
      expect(screen.getByTestId('positioner')).toHaveAttribute('data-side', 'right'),
    )
    expect(screen.getByTestId('positioner')).toHaveAttribute('data-align', 'start')
  })

  it('renders a nested root as a div with data-nested and its own viewport', async () => {
    @Component({
      imports: [NavigationMenu],
      template: `<nav hamurNavigationMenuRoot defaultValue="one" data-testid="outer">
        <ul hamurNavigationMenuList>
          <li hamurNavigationMenuItem value="one">
            <button hamurNavigationMenuTrigger>One</button>
            <div hamurNavigationMenuContent>
              <div hamurNavigationMenuRoot defaultValue="inner" data-testid="inner">
                <ul hamurNavigationMenuList>
                  <li hamurNavigationMenuItem value="inner">
                    <button hamurNavigationMenuTrigger data-testid="inner-trigger">Inner</button>
                    <div hamurNavigationMenuContent data-testid="inner-content">
                      <a hamurNavigationMenuLink href="#">X</a>
                    </div>
                  </li>
                </ul>
                <div hamurNavigationMenuViewport data-testid="inner-viewport"></div>
              </div>
            </div>
          </li>
        </ul>
        ${PORTAL}
      </nav>`,
    })
    class Host {}
    await render(Host)
    await waitFor(() => expect(screen.getByTestId('inner-content')).toBeInTheDocument())
    expect(screen.getByTestId('outer').tagName).toBe('NAV')
    expect(screen.getByTestId('outer')).not.toHaveAttribute('data-nested')
    expect(screen.getByTestId('inner')).toHaveAttribute('data-nested')
    expect(screen.getByTestId('inner-viewport')).toContainElement(
      screen.getByTestId('inner-content'),
    )
    expect(screen.getByTestId('inner-trigger')).toHaveAttribute('aria-expanded', 'true')
  })

  it('throws an upstream-worded error for a part outside its root, and none for a positioner outside a portal', async () => {
    @Component({
      imports: [NavigationMenu],
      template: `<button hamurNavigationMenuTrigger>x</button>`,
    })
    class Alone {}
    await expect(render(Alone)).rejects.toThrow(/NavigationMenuRootContext is missing/)
    @Component({
      imports: [NavigationMenu],
      template: `<nav hamurNavigationMenuRoot><div hamurNavigationMenuPositioner></div></nav>`,
    })
    class NoPortal {}
    // Decision 91: a Positioner without its Portal renders in place.
    await expect(render(NoPortal)).resolves.toBeDefined()
  })
})

describe('NavigationMenu asleep', () => {
  function menus(count: number) {
    @Component({
      imports: [NavigationMenu],
      template: `
        @for (index of indexes; track index) {
          <nav hamurNavigationMenuRoot>
            <ul hamurNavigationMenuList>
              <li hamurNavigationMenuItem value="one">
                <button hamurNavigationMenuTrigger [attr.data-testid]="'trigger-' + index">
                  One
                </button>
                <div hamurNavigationMenuContent [attr.data-testid]="'content-' + index">
                  <a hamurNavigationMenuLink href="#">A</a>
                </div>
              </li>
            </ul>
            <ng-template hamurNavigationMenuPortal>
              <div hamurNavigationMenuPositioner>
                <nav hamurNavigationMenuPopup>
                  <div hamurNavigationMenuViewport></div>
                </nav>
              </div>
            </ng-template>
          </nav>
        }
      `,
    })
    class Host {
      indexes = Array.from({ length: count }, (_, index) => index)
    }
    return Host
  }

  async function documentListeners(count: number) {
    const added = vi.spyOn(document, 'addEventListener')
    const rendered = await render(menus(count))
    const calls = added.mock.calls.length
    added.mockRestore()
    return { calls, ...rendered }
  }

  it('adds no document listener for 100 closed menus, and the first press opens one', async () => {
    const empty = await documentListeners(0)
    const many = await documentListeners(100)
    expect(many.calls).toBe(empty.calls)
    expect(document.querySelector('[data-base-ui-portal]')).toBe(null)

    await fireEvent.click(screen.getByTestId('trigger-7'))
    await waitFor(() => expect(screen.getByTestId('content-7')).toBeInTheDocument())
    expect(document.querySelectorAll('[data-base-ui-portal]')).toHaveLength(1)
    expect(screen.getByTestId('trigger-7')).toHaveAttribute('aria-expanded', 'true')
  })
})
