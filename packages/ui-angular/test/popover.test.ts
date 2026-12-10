import { Component, afterNextRender, signal, viewChild } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Popover, createPopoverHandle } from '../src/popover'
import type { PopoverOpenChangeEvent, PopoverRoot } from '../src/popover'
import { isJSDOM, render, screen, waitFor } from './helpers'

const TEMPLATE = `
  <ng-container hamurPopoverRoot #popover="hamurPopoverRoot"
    [open]="open()" [defaultOpen]="defaultOpen" [modal]="modal"
    (openChange)="onOpenChange($event)">
    <button hamurPopoverTrigger data-testid="trigger" [openOnHover]="openOnHover" [delay]="delay">Open</button>
    <div data-testid="outside">Outside</div>
    <ng-template hamurPopoverPortal [keepMounted]="keepMounted">
      <div hamurPopoverBackdrop data-testid="backdrop"></div>
      <div hamurPopoverPositioner data-testid="positioner" [sideOffset]="8">
        <div hamurPopoverPopup data-testid="popup">
          <div hamurPopoverArrow data-testid="arrow"></div>
          <h2 hamurPopoverTitle>Title</h2>
          <p hamurPopoverDescription>Description</p>
          <button hamurPopoverClose data-testid="close">Close</button>
        </div>
      </div>
    </ng-template>
  </ng-container>
`

function create(
  options: {
    defaultOpen?: boolean
    keepMounted?: boolean
    modal?: boolean | 'trap-focus'
    openOnHover?: boolean
    delay?: number
  } = {},
) {
  const onOpenChange = vi.fn()
  @Component({ imports: [Popover], template: TEMPLATE })
  class Host {
    open = signal<boolean | undefined>(undefined)
    defaultOpen = options.defaultOpen ?? false
    keepMounted = options.keepMounted ?? false
    modal = options.modal ?? false
    openOnHover = options.openOnHover ?? false
    delay = options.delay ?? 300
    onOpenChange = (event: PopoverOpenChangeEvent) => onOpenChange(event.open, event.details)
  }
  return { Host, onOpenChange }
}

describe('Popover smoke', () => {
  it('opens and closes through the trigger and the close button', async () => {
    const { Host, onOpenChange } = create()
    const { user } = await render(Host)
    expect(screen.queryByTestId('popup')).toBe(null)
    const trigger = screen.getByTestId('trigger')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog')
    await user.click(trigger)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    expect(onOpenChange).toHaveBeenLastCalledWith(
      true,
      expect.objectContaining({ reason: 'trigger-press' }),
    )
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const popup = screen.getByTestId('popup')
    expect(popup).toHaveAttribute('role', 'dialog')
    expect(trigger).toHaveAttribute('aria-controls', popup.id)
    expect(trigger).toHaveAttribute('data-popup-open')
    // The popup is in the positioner, which is in a portal element appended to the body.
    expect(popup.parentElement).toBe(screen.getByTestId('positioner'))
    expect(popup.closest('[data-base-ui-portal]')?.parentElement).toBe(document.body)
    await user.click(screen.getByTestId('close'))
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'close-press' }),
    )
    expect(document.querySelector('[data-base-ui-portal]')).toBe(null)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes on Escape and returns focus to the trigger', async () => {
    const { Host, onOpenChange } = create()
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    await user.click(trigger)
    // Initial focus goes to the first tabbable element of the popup.
    await waitFor(() => expect(screen.getByTestId('close')).toHaveFocus())
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'escape-key' }),
    )
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('closes on an outside press', async () => {
    const { Host, onOpenChange } = create()
    const { user } = await render(Host)
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    await user.click(screen.getByTestId('outside'))
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'outside-press' }),
    )
  })

  it('supports a controlled open', async () => {
    const { Host, onOpenChange } = create()
    const { user, component } = await render(Host)
    component.open.set(false)
    await user.click(screen.getByTestId('trigger'))
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('popup')).toBe(null)
    component.open.set(true)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    component.open.set(false)
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('labels the popup with the title and the description', async () => {
    const { Host } = create({ defaultOpen: true })
    await render(Host)
    const popup = screen.getByTestId('popup')
    expect(popup).toHaveAttribute('aria-labelledby', screen.getByText('Title').id)
    expect(popup).toHaveAttribute('aria-describedby', screen.getByText('Description').id)
    expect(screen.getByText('Title').tagName).toBe('H2')
    expect(screen.getByText('Description').tagName).toBe('P')
  })

  it('keeps a keepMounted portal hidden while closed', async () => {
    const { Host } = create({ keepMounted: true })
    const { user } = await render(Host)
    expect(screen.getByTestId('popup')).toBeInTheDocument()
    expect(screen.getByTestId('positioner')).toHaveAttribute('hidden')
    expect(screen.getByTestId('backdrop')).toHaveAttribute('hidden')
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('positioner')).not.toHaveAttribute('hidden'))
  })

  it('leaves no selector attributes in the DOM', async () => {
    const { Host } = create({ defaultOpen: true })
    const { container } = await render(Host)
    const html = container.innerHTML + document.body.innerHTML
    expect(html).not.toMatch(/hamurpopover/i)
    for (const testId of ['trigger', 'popup', 'positioner', 'arrow', 'backdrop', 'close']) {
      for (const name of screen.getByTestId(testId).getAttributeNames()) {
        expect(name.toLowerCase().startsWith('hamurpopover')).toBe(false)
      }
    }
  })

  it('renders the positioner, popup, arrow and backdrop like upstream', async () => {
    const { Host } = create({ defaultOpen: true })
    await render(Host)
    const positioner = screen.getByTestId('positioner')
    expect(positioner).toHaveAttribute('role', 'presentation')
    expect(positioner).toHaveAttribute('data-open')
    expect(positioner).toHaveAttribute('data-side', 'bottom')
    expect(positioner).toHaveAttribute('data-align', 'center')
    const popup = screen.getByTestId('popup')
    expect(popup).toHaveAttribute('data-open')
    expect(popup).toHaveAttribute('data-side', 'bottom')
    expect(popup).toHaveAttribute('tabindex', '-1')
    expect(popup).toHaveAttribute('data-base-ui-focusable')
    const arrow = screen.getByTestId('arrow')
    expect(arrow).toHaveAttribute('aria-hidden', 'true')
    expect(arrow).toHaveAttribute('data-side', 'bottom')
    const backdrop = screen.getByTestId('backdrop')
    expect(backdrop).toHaveAttribute('role', 'presentation')
    expect(backdrop).toHaveAttribute('data-open')
  })

  it('does not render the internal backdrop of a non-modal popover and renders it for a modal one', async () => {
    const internalBackdrops = () =>
      Array.from(document.querySelectorAll('[role="presentation"][data-base-ui-inert]')).filter(
        (element) => !element.hasAttribute('data-testid'),
      )
    const nonModal = create({ defaultOpen: true })
    const first = await render(nonModal.Host)
    expect(internalBackdrops()).toHaveLength(0)
    first.unmount()
    const modal = create({ defaultOpen: true, modal: true })
    await render(modal.Host)
    const [internal] = internalBackdrops()
    expect(internal).toBeDefined()
    expect(internal.nextElementSibling).toBe(screen.getByTestId('positioner'))
  })

  it('opens on hover after the delay', async () => {
    const { Host, onOpenChange } = create({ openOnHover: true, delay: 60 })
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    await user.hover(trigger)
    expect(screen.queryByTestId('popup')).toBe(null)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    expect(onOpenChange).toHaveBeenLastCalledWith(
      true,
      expect.objectContaining({ reason: 'trigger-hover' }),
    )
    expect(trigger).toHaveAttribute('data-popup-open')
    // Hover-opened popovers are not modal in focus terms and have no trigger focus guards.
    expect(document.querySelectorAll('[data-base-ui-focus-guard]').length).toBe(0)
    await user.unhover(trigger)
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('does not open on hover without openOnHover', async () => {
    const { Host } = create({ delay: 10 })
    const { user } = await render(Host)
    await user.hover(screen.getByTestId('trigger'))
    await new Promise((resolve) => setTimeout(resolve, 80))
    expect(screen.queryByTestId('popup')).toBe(null)
  })

  it('opens from a detached trigger through a handle and passes the payload', async () => {
    const handle = createPopoverHandle<string>()
    @Component({
      imports: [Popover],
      template: `
        <button hamurPopoverTrigger [handle]="handle" payload="hello" data-testid="detached">
          Open
        </button>
        <ng-container hamurPopoverRoot [handle]="handle" #popover="hamurPopoverRoot">
          <ng-template hamurPopoverPortal>
            <div hamurPopoverPositioner>
              <div hamurPopoverPopup data-testid="popup">{{ popover.payload() }}</div>
            </div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {
      handle = handle
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('detached'))
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveTextContent('hello'))
    expect(handle.isOpen).toBe(true)
    handle.close()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(handle.isOpen).toBe(false)
  })

  it('switches between detached triggers and updates the active trigger', async () => {
    const handle = createPopoverHandle<string>()
    @Component({
      imports: [Popover],
      template: `
        <button hamurPopoverTrigger [handle]="handle" payload="one" id="one" data-testid="one">
          1
        </button>
        <button hamurPopoverTrigger [handle]="handle" payload="two" id="two" data-testid="two">
          2
        </button>
        <ng-container hamurPopoverRoot [handle]="handle" #popover="hamurPopoverRoot">
          <ng-template hamurPopoverPortal>
            <div hamurPopoverPositioner>
              <div hamurPopoverPopup data-testid="popup">
                <div hamurPopoverViewport>{{ popover.payload() }}</div>
              </div>
            </div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {
      handle = handle
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('one'))
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveTextContent('one'))
    expect(screen.getByTestId('one')).toHaveAttribute('aria-expanded', 'true')
    handle.open('two')
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveTextContent('two'))
    expect(screen.getByTestId('two')).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByTestId('one')).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByTestId('popup').querySelector('[data-current]')).not.toBe(null)
  })

  it('exposes actionsRef and closes imperatively', async () => {
    const actionsRef = { current: null as { close(): void; unmount(): void } | null }
    @Component({
      imports: [Popover],
      template: `
        <ng-container hamurPopoverRoot [defaultOpen]="true" [actionsRef]="actionsRef">
          <ng-template hamurPopoverPortal>
            <div hamurPopoverPositioner>
              <div hamurPopoverPopup data-testid="popup"></div>
            </div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {
      actionsRef = actionsRef
    }
    await render(Host)
    expect(screen.getByTestId('popup')).toBeInTheDocument()
    actionsRef.current!.close()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('inherits the tree of a parent popover and closes only the topmost on Escape', async () => {
    @Component({
      imports: [Popover],
      template: `
        <ng-container hamurPopoverRoot [defaultOpen]="true">
          <ng-template hamurPopoverPortal>
            <div hamurPopoverPositioner>
              <div hamurPopoverPopup data-testid="outer">
                <ng-container hamurPopoverRoot>
                  <button hamurPopoverTrigger data-testid="inner-trigger">Inner</button>
                  <ng-template hamurPopoverPortal>
                    <div hamurPopoverPositioner>
                      <div hamurPopoverPopup data-testid="inner"></div>
                    </div>
                  </ng-template>
                </ng-container>
              </div>
            </div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {}
    const { user } = await render(Host)
    await user.click(screen.getByTestId('inner-trigger'))
    await waitFor(() => expect(screen.getByTestId('inner')).toBeInTheDocument())
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByTestId('inner')).toBe(null))
    expect(screen.getByTestId('outer')).toBeInTheDocument()
  })

  it('is destroyed while open without errors and removes its DOM', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    @Component({
      imports: [Popover],
      template: `
        @if (show()) {
          <ng-container hamurPopoverRoot [defaultOpen]="true" [modal]="true">
            <button hamurPopoverTrigger>Open</button>
            <ng-template hamurPopoverPortal>
              <div hamurPopoverPositioner>
                <div hamurPopoverPopup data-testid="popup">
                  <button hamurPopoverClose>x</button>
                </div>
              </div>
            </ng-template>
          </ng-container>
        }
      `,
    })
    class Host {
      show = signal(true)
    }
    const { component, flush } = await render(Host)
    expect(screen.getByTestId('popup')).toBeInTheDocument()
    component.show.set(false)
    await flush()
    expect(screen.queryByTestId('popup')).toBe(null)
    expect(document.querySelector('[data-base-ui-portal]')).toBe(null)
    expect(document.querySelector('[data-base-ui-focus-guard]')).toBe(null)
    expect(error).not.toHaveBeenCalled()
  })

  it('throws a clear error when a part is used outside its root', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    @Component({
      imports: [Popover],
      template: `<button hamurPopoverTrigger>Open</button>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/must be either used within a <Popover.Root>/)
    error.mockRestore()
  })

  // Handwritten translations of upstream tests that read the store through a React context hook
  // (`usePopoverRootContext` in a child component). The assertions are upstream's.
  describe('internal openchange event (translated from PopoverRoot.test.tsx)', () => {
    function createSpy(onOpenChange: (open: boolean) => void) {
      const internal = vi.fn()
      @Component({
        imports: [Popover],
        template: `
          <ng-container
            hamurPopoverRoot
            #popover="hamurPopoverRoot"
            [defaultOpen]="true"
            (openChange)="change($event)"
          >
            <ng-template hamurPopoverPortal>
              <div hamurPopoverPositioner>
                <div hamurPopoverPopup><p>Popover content</p></div>
              </div>
            </ng-template>
          </ng-container>
        `,
      })
      class Host {
        readonly popover = viewChild.required<PopoverRoot>('popover')
        change = (event: PopoverOpenChangeEvent) => {
          onOpenChange(event.open)
          if (!event.open && cancel) {
            event.details.cancel()
          }
        }
        constructor() {
          afterNextRender(() => this.popover().store.context.events.on('openchange', internal))
        }
      }
      let cancel = false
      return {
        Host,
        internal,
        cancelCloses: () => {
          cancel = true
        },
      }
    }

    it('emits a single internal openchange when closing on Escape', async () => {
      const { Host, internal } = createSpy(() => {})
      const { user } = await render(Host)
      await user.keyboard('[Escape]')
      await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
      expect(internal.mock.calls.length).toBe(1)
      expect(internal.mock.calls[0][0]).toMatchObject({ open: false, reason: 'escape-key' })
    })

    it('does not emit internal openchange when an Escape close is canceled', async () => {
      const { Host, internal, cancelCloses } = createSpy(() => {})
      cancelCloses()
      const { user } = await render(Host)
      await user.keyboard('[Escape]')
      expect(screen.queryByRole('dialog')).not.toBe(null)
      expect(internal.mock.calls.length).toBe(0)
    })
  })

  it.skipIf(isJSDOM)('waits for the exit transition to finish before unmounting', async () => {
    ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = false
    const ended = vi.fn()
    @Component({
      imports: [Popover],
      template: `
        <style>
          .popup {
            opacity: 0;
            transition: opacity 200ms;
          }
          .popup[data-open] {
            opacity: 1;
          }
        </style>
        <ng-container hamurPopoverRoot [open]="open()">
          <button hamurPopoverTrigger>Open</button>
          <ng-template hamurPopoverPortal [keepMounted]="true">
            <div hamurPopoverPositioner data-testid="positioner">
              <div
                hamurPopoverPopup
                class="popup"
                data-testid="popup"
                (transitionend)="ended()"
              ></div>
            </div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {
      open = signal(true)
      ended = ended
    }
    const { component, app } = await render(Host)
    // A transition needs a rendered frame before the change it animates.
    await new Promise((resolve) => requestAnimationFrame(resolve))
    await new Promise((resolve) => setTimeout(resolve, 0))
    component.open.set(false)
    app.tick()
    await waitFor(() => expect(screen.getByTestId('popup')).not.toHaveAttribute('data-open'))
    await waitFor(() => expect(ended).toHaveBeenCalledTimes(1))
    expect(screen.getByTestId('positioner')).toHaveAttribute('hidden')
  })
})

describe('Popover opened by hover, then clicked', () => {
  it('leaves the guards and owner that the click adds unmarked, before the next element', async () => {
    @Component({
      imports: [Popover],
      template: `
        <div #wrap data-testid="wrap">
          <ng-container hamurPopoverRoot [modal]="false">
            <button hamurPopoverTrigger data-testid="trigger" [openOnHover]="true" [delay]="20">
              Open
            </button>
            <ng-template hamurPopoverPortal [container]="wrap">
              <div hamurPopoverPositioner>
                <div hamurPopoverPopup data-testid="popup">Content</div>
              </div>
            </ng-template>
          </ng-container>
          <button data-testid="outside">Outside</button>
        </div>
      `,
    })
    class Host {}
    const { user } = await render(Host)
    const wrap = screen.getByTestId('wrap')
    const trigger = screen.getByTestId('trigger')

    await user.hover(trigger)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    // A hover-opened popup has no focus manager yet, so no guards.
    expect(wrap.querySelectorAll('[data-base-ui-focus-guard]').length).toBe(0)

    await user.click(trigger)
    await waitFor(() =>
      expect(wrap.querySelectorAll('[data-base-ui-focus-guard][data-type="outside"]').length).toBe(
        2,
      ),
    )

    // Upstream marks before the guards and owner that the click adds exist.
    const outsideGuards = wrap.querySelectorAll('[data-base-ui-focus-guard][data-type="outside"]')
    const owner = wrap.querySelector('[aria-owns]')
    expect(owner).not.toBe(null)
    for (const element of [...outsideGuards, owner!]) {
      expect(element).not.toHaveAttribute('data-base-ui-inert')
    }
    // The sibling that was already there is marked.
    expect(screen.getByTestId('outside')).toHaveAttribute('data-base-ui-inert')

    // React inserts the guards that mount with the click before the next element it rendered
    // (the Outside button), not after the portal node, which it appended to the end of the wrapper
    // when the popup mounted: trigger, its guard, the outside guards and owner, Outside, portal
    // node (as upstream renders this template in Chromium).
    const triggerGuard = trigger.nextElementSibling!
    expect(triggerGuard).toHaveAttribute('data-base-ui-focus-guard')
    expect(triggerGuard).not.toHaveAttribute('data-type')
    expect(triggerGuard.nextElementSibling).toBe(outsideGuards[0])
    expect(outsideGuards[1].nextElementSibling).toBe(screen.getByTestId('outside'))
    expect(wrap.lastElementChild).toHaveAttribute('data-base-ui-portal')
  })

  it('puts the guards and owner after the portal node when nothing follows them', async () => {
    @Component({
      imports: [Popover],
      template: `
        <div #wrap data-testid="wrap">
          <ng-container hamurPopoverRoot [modal]="false">
            <button hamurPopoverTrigger data-testid="trigger" [openOnHover]="true" [delay]="20">
              Open
            </button>
            <ng-template hamurPopoverPortal [container]="wrap">
              <div hamurPopoverPositioner>
                <div hamurPopoverPopup data-testid="popup">Content</div>
              </div>
            </ng-template>
          </ng-container>
        </div>
      `,
    })
    class Host {}
    const { user } = await render(Host)
    const wrap = screen.getByTestId('wrap')
    const trigger = screen.getByTestId('trigger')
    await user.hover(trigger)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    await user.click(trigger)
    await waitFor(() =>
      expect(wrap.querySelectorAll('[data-base-ui-focus-guard][data-type="outside"]').length).toBe(
        2,
      ),
    )
    // React appends them: the portal node, the trigger's guard, the outside guards and owner.
    const outsideGuards = wrap.querySelectorAll('[data-base-ui-focus-guard][data-type="outside"]')
    const triggerGuard = wrap.querySelector('[data-base-ui-portal]')!.nextElementSibling!
    expect(triggerGuard).toHaveAttribute('data-base-ui-focus-guard')
    expect(triggerGuard).not.toHaveAttribute('data-type')
    expect(triggerGuard.nextElementSibling).toBe(outsideGuards[0])
    expect(wrap.lastElementChild).toBe(outsideGuards[1])
  })
})

describe('Popover id references', () => {
  function host(title: string) {
    class Host {}
    Component({
      imports: [Popover],
      template: `
        <ng-container hamurPopoverRoot>
          <button hamurPopoverTrigger data-testid="trigger">Open</button>
          <ng-template hamurPopoverPortal>
            <div hamurPopoverPositioner>
              <div hamurPopoverPopup data-testid="popup">
                ${title}
                <p hamurPopoverDescription id="description">Description</p>
              </div>
            </div>
          </ng-template>
        </ng-container>
      `,
    })(Host)
    return Host
  }

  it('names the popup from the trigger only while the popup is open', async () => {
    const { user } = await render(host(''))
    const trigger = screen.getByTestId('trigger')
    expect(trigger).not.toHaveAttribute('aria-controls')
    await user.click(trigger)
    const popup = await screen.findByTestId('popup')
    expect(popup.id).not.toBe('')
    expect(trigger).toHaveAttribute('aria-controls', popup.id)
    await user.click(trigger)
    await waitFor(() => expect(trigger).not.toHaveAttribute('aria-controls'))
  })

  it('labels the popup by the title and describes it by the description', async () => {
    const { user } = await render(host('<h2 hamurPopoverTitle>Title</h2>'))
    await user.click(screen.getByTestId('trigger'))
    const popup = await screen.findByTestId('popup')
    const title = popup.querySelector('h2')!
    expect(title.id).not.toBe('')
    expect(popup).toHaveAttribute('aria-labelledby', title.id)
    expect(popup).toHaveAttribute('aria-describedby', 'description')
  })

  it("names the author's id on the title", async () => {
    const { user } = await render(host('<h2 hamurPopoverTitle id="author-title">Title</h2>'))
    await user.click(screen.getByTestId('trigger'))
    expect(await screen.findByTestId('popup')).toHaveAttribute('aria-labelledby', 'author-title')
  })

  it('leaves aria-labelledby out without a title', async () => {
    const { user } = await render(host(''))
    await user.click(screen.getByTestId('trigger'))
    expect(await screen.findByTestId('popup')).not.toHaveAttribute('aria-labelledby')
  })
})

describe('Popover asleep', () => {
  function popovers(count: number) {
    @Component({
      imports: [Popover],
      template: `
        @for (index of indexes; track index) {
          <ng-container hamurPopoverRoot>
            <button hamurPopoverTrigger [attr.data-testid]="'trigger-' + index">Open</button>
            <ng-template hamurPopoverPortal>
              <div hamurPopoverPositioner>
                <div hamurPopoverPopup [attr.data-testid]="'popup-' + index">Content</div>
              </div>
            </ng-template>
          </ng-container>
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
    const rendered = await render(popovers(count))
    const calls = added.mock.calls.length
    added.mockRestore()
    return { calls, ...rendered }
  }

  it('adds no document listener for 100 closed popovers, and the first press opens one', async () => {
    const empty = await documentListeners(0)
    const many = await documentListeners(100)
    expect(many.calls).toBe(empty.calls)
    expect(screen.queryByRole('dialog')).toBe(null)

    await many.user.click(screen.getByTestId('trigger-7'))
    expect(screen.getByTestId('trigger-7')).toHaveAttribute('aria-expanded', 'true')
    expect(await screen.findByTestId('popup-7')).toBeInTheDocument()
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
  })
})

describe('Popover woken by its open input', () => {
  it('opens and closes a controlled popover that has no trigger', async () => {
    const open = signal(false)
    @Component({
      imports: [Popover],
      template: `<ng-container hamurPopoverRoot [open]="open()">
        <ng-template hamurPopoverPortal>
          <div hamurPopoverPositioner><div hamurPopoverPopup data-testid="popup">Content</div></div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      open = open
    }
    await render(Host)
    expect(screen.queryByTestId('popup')).toBe(null)
    open.set(true)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    open.set(false)
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })
})
