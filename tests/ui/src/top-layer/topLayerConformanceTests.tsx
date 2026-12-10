import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { Toast } from '@base-ui/react/toast'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import { isJSDOM, isScrollLocked, popupFocusPropsTests, waitSingleFrame } from '#test-utils'
import type { createRenderer } from '#test-utils'
import { reset as resetLoggedWarnings } from '../../../../packages/ui-utils/src/warn'
import { POPOVER_RESET } from '../../portalRemoved.mts'

type Parts = Record<string, any>
type User = Awaited<ReturnType<ReturnType<typeof createRenderer>['render']>>['user']

/** What a component's own instance is written with (`TopLayerConformanceConfig.instance`). */
export interface TopLayerInstance {
  /** The test id prefix: `''` for the outer instance, `inner-` for the one inside it. */
  prefix: string
  portal: boolean
  rootProps?: Record<string, any>
  /** The Positioner's style and props. */
  positionerProps: Record<string, any>
  /** The Popup's style and props. */
  popupProps: Record<string, any>
  /** What the Popup holds: the `inside` button, the closing part and the inner instance. */
  children: React.ReactNode
}

export interface TopLayerConformanceConfig {
  render: ReturnType<typeof createRenderer>['render']
  /** The component's namespace (`Popover`, `Dialog`, ...). */
  parts: Parts
  /** The name in its warnings. */
  name: string
  /** A Positioner holds the Popup (Popover); otherwise the Popup, or the Viewport, is placed. */
  positioned?: boolean
  /** The Popup is written in a Viewport, which is the placed element (Drawer). */
  viewport?: boolean
  /** A press outside closes it (not AlertDialog's). */
  outsidePress?: boolean
  /** The props of the inner Positioner, so it covers the outer Popup. */
  innerPositionerProps?: Record<string, any>
  /** What the Popup holds before the suite's own buttons (Spotlight's Title). */
  popupChildren?: React.ReactNode
  /** Whether the Popup's default initial focus is its first tabbable (Drawer's is the Popup). */
  initialFocus?: boolean
  /** The trigger's role in `popupFocusPropsTests` (Select's `combobox`). */
  triggerRole?: 'button' | 'combobox'
  /** The outer Positioner's props (Select's `alignItemWithTrigger`). */
  positionerProps?: Record<string, any>
  /** The Root around an instance's trigger and content (a Menubar around a Menu's). */
  root?: (props: Record<string, any>, children: React.ReactNode, parts: Parts) => React.ReactNode
  /** The trigger, given its test id (a Combobox's Input beside its Trigger). */
  trigger?: (testId: string, parts: Parts) => React.ReactNode
  /** Opens the popup from its trigger; a press by default. */
  open?: (user: User, trigger: HTMLElement) => Promise<void>
  /** The reason an opening gives `onOpenChange`. */
  openReason?: string
  /** A part in the Popup that closes it, given its test id; `null` when there is none. */
  close?: ((testId: string, parts: Parts) => React.ReactNode) | null
  /** The reason a press outside gives `onOpenChange` (NavigationMenu's `focus-out`). */
  outsideReason?: string
  /** The reason the closing part gives `onOpenChange`. */
  closeReason?: string
  /** The parts of an instance written in the Popup (a submenu's); `false` when there is none. */
  nested?: Parts | false
  /** Opens the instance written in the Popup from its trigger; a press by default. */
  openNested?: (user: User, trigger: HTMLElement) => Promise<void>
  /** Whether the Popup manages focus: its focus props and focus return (not a Tooltip's). */
  focus?: boolean
  /** Whether the popup of this trigger is open; its `data-popup-open` by default. */
  opened?: (trigger: HTMLElement) => boolean
  /** The Root's change callback and whether its value means open (NavigationMenu's `onValueChange`). */
  change?: { prop: string; opened: (value: any) => boolean }
  /** The whole instance, for a component whose Popup is not in its Root's order (NavigationMenu). */
  instance?: (args: TopLayerInstance) => React.ReactNode
}

const CLIP = { overflow: 'hidden', transform: 'translateX(0)', width: 60, height: 24 }
const OUTER = { width: 120, height: 80 }
const INNER = { width: 60, height: 40 }
const PLACED_OUTER = { position: 'fixed', top: 120, left: 120, ...OUTER }
const PLACED_INNER = { position: 'fixed', top: 130, left: 130, ...INNER }
const IN_VIEWPORT = { margin: '120px 0 0 120px', ...OUTER }
const VIEWPORT = { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0 }
const BACKDROP = { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0 }

const TOAST_VIEWPORT = { position: 'fixed', top: 0, right: 0, width: 160 }
const toastManager = Toast.createToastManager()

function Toasts() {
  return Toast.useToastManager().toasts.map((toast: any) => (
    <Toast.Root key={toast.id} toast={toast} data-testid="toast" style={{ height: 40 }}>
      <Toast.Title />
    </Toast.Root>
  ))
}

const byTestId = (id: string) => screen.getByTestId(id)
const isOpen = (element: Element) => element.matches(':popover-open')

/** The element at the center of `element`'s box. */
function atCenter(element: Element) {
  const box = element.getBoundingClientRect()
  return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
}

function collectWarnings() {
  const messages: string[] = []
  const spy = vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
    messages.push(args.map(String).join(' '))
  })
  onTestFinished(() => spy.mockRestore())
  return messages
}

/**
 * Decision 91's scenarios (BN-547, BN-548): a popup written without its Portal renders where it
 * is written and joins the browser's top layer as `popover="manual"`; with its Portal nothing
 * changes. The cases that read the top layer run in a browser; the fallback without
 * `showPopover` and the modal side effects run everywhere.
 */
export function topLayerConformanceTests(config: TopLayerConformanceConfig) {
  const { render, parts: P, name, positioned = false, viewport = false } = config
  const outsidePress = config.outsidePress ?? true
  const nested = config.nested ?? P
  const focus = config.focus ?? true
  const openReason = config.openReason ?? 'trigger-press'
  const closeReason = config.closeReason ?? 'close-press'
  const outsideReason = config.outsideReason ?? 'outside-press'
  const close =
    config.close === undefined
      ? (testId: string, parts: Parts) => <parts.Close data-testid={testId}>Close</parts.Close>
      : config.close
  const writeRoot =
    config.root ??
    ((props: Record<string, any>, children: React.ReactNode, parts: Parts) => (
      <parts.Root {...props}>{children}</parts.Root>
    ))
  const writeTrigger =
    config.trigger ??
    ((testId: string, parts: Parts) => <parts.Trigger data-testid={testId}>Open</parts.Trigger>)
  const opened =
    config.opened ?? ((trigger: HTMLElement) => trigger.hasAttribute('data-popup-open'))
  const openFrom = config.open ?? ((user: User, trigger: HTMLElement) => user.click(trigger))
  /** Opens the outer popup and lets its placement settle before the next interaction. */
  const openInner = async (user: User) => {
    await (config.openNested ?? openFrom)(user, byTestId('inner-trigger'))
    await waitFor(() => {
      expect(opened(byTestId('inner-trigger'))).toBe(true)
    })
    await waitFor(() => {
      expect(byTestId('inner-popup')).toBeVisible()
    })
    await act(() => waitSingleFrame())
  }
  const closedPopup = () =>
    waitFor(() => {
      expect(opened(byTestId('trigger'))).toBe(false)
    })
  const openPopup = async (user: User) => {
    await openFrom(user, byTestId('trigger'))
    await waitFor(() => {
      expect(opened(byTestId('trigger'))).toBe(true)
    })
    await waitFor(() => {
      expect(byTestId('popup')).toBeVisible()
    })
    await act(() => waitSingleFrame())
  }
  const change = config.change ?? { prop: 'onOpenChange', opened: (value: boolean) => value }
  const placedId = (prefix: string) =>
    `${prefix}${positioned ? 'positioner' : viewport ? 'viewport' : 'popup'}`

  function Instance(props: {
    prefix: string
    portal: boolean
    parts: Parts
    rootProps?: Record<string, any>
    popupProps?: Record<string, any>
    backdrop?: boolean
    children?: React.ReactNode
  }) {
    const { prefix, parts: own } = props
    const inner = prefix !== ''
    const popupProps = {
      'data-testid': `${prefix}popup`,
      style: positioned
        ? inner
          ? INNER
          : OUTER
        : viewport
          ? inner
            ? INNER
            : IN_VIEWPORT
          : inner
            ? PLACED_INNER
            : PLACED_OUTER,
      ...props.popupProps,
    }
    const positionerProps = {
      'data-testid': `${prefix}positioner`,
      ...(inner ? config.innerPositionerProps : config.positionerProps),
    }
    const children = (
      <React.Fragment>
        {config.popupChildren}
        <button data-testid={`${prefix}inside`}>Inside</button>
        {close?.(`${prefix}close`, own)}
        {props.children}
      </React.Fragment>
    )
    if (config.instance) {
      return config.instance({
        prefix,
        portal: props.portal,
        rootProps: props.rootProps,
        positionerProps,
        popupProps,
        children,
      })
    }
    const popup = <own.Popup {...popupProps}>{children}</own.Popup>
    let placed = popup
    if (positioned) {
      placed = <own.Positioner {...positionerProps}>{popup}</own.Positioner>
    } else if (viewport) {
      placed = (
        <own.Viewport data-testid={`${prefix}viewport`} style={VIEWPORT}>
          {popup}
        </own.Viewport>
      )
    }
    const content = (
      <React.Fragment>
        {props.backdrop && <own.Backdrop data-testid={`${prefix}backdrop`} style={BACKDROP} />}
        {placed}
      </React.Fragment>
    )
    return writeRoot(
      props.rootProps ?? {},
      <React.Fragment>
        {writeTrigger(`${prefix}trigger`, own)}
        {props.portal ? <own.Portal>{content}</own.Portal> : content}
      </React.Fragment>,
      own,
    )
  }

  function Scene(props: {
    rootProps?: Record<string, any>
    popupProps?: Record<string, any>
    portal?: boolean
    inner?: 'in-place' | 'portal'
    backdrop?: boolean
    toast?: 'portal' | 'in-place'
  }) {
    const backdrop = props.backdrop ?? (!positioned && outsidePress)
    return (
      <div>
        <input data-testid="before" />
        <div data-testid="clip" style={CLIP}>
          <Instance
            prefix=""
            parts={P}
            portal={props.portal ?? false}
            rootProps={props.rootProps}
            popupProps={props.popupProps}
            backdrop={backdrop}
          >
            {props.inner && nested && (
              <Instance prefix="inner-" parts={nested} portal={props.inner === 'portal'} />
            )}
          </Instance>
        </div>
        <button data-testid="after">After</button>
        <div data-testid="outside" style={{ height: 40 }}>
          Outside
        </div>
        {props.toast === 'portal' && (
          <Toast.Provider>
            <Toast.Portal>
              <Toast.Viewport data-testid="toast-viewport" />
            </Toast.Portal>
          </Toast.Provider>
        )}
        {props.toast === 'in-place' && (
          <Toast.Provider toastManager={toastManager} timeout={0}>
            <Toast.Viewport data-testid="toast-viewport" style={TOAST_VIEWPORT}>
              <Toasts />
            </Toast.Viewport>
          </Toast.Provider>
        )}
      </div>
    )
  }

  // A modal popup's page is under its backdrop: the press outside lands there.
  const outside = () => byTestId(positioned ? 'outside' : 'backdrop')

  describe(`<${name} /> in the top layer`, () => {
    let style: HTMLStyleElement | undefined

    beforeEach(() => {
      globalThis.BASE_UI_ANIMATIONS_DISABLED = true
      resetLoggedWarnings()
      if (!positioned) {
        style = document.createElement('style')
        style.textContent = POPOVER_RESET
        document.head.append(style)
      }
    })

    afterEach(() => {
      style?.remove()
      style = undefined
    })

    describe.runIf(focus)('Popup focus props in place', () => {
      popupFocusPropsTests({
        render,
        alwaysMounted: true,
        initialFocus: config.initialFocus ?? true,
        triggerRole: config.triggerRole,
        createComponent: ({ children, initialFocus, finalFocus }) => {
          const focusProps =
            config.initialFocus === false ? { finalFocus } : { initialFocus, finalFocus }
          const popup = (
            <P.Popup {...focusProps}>
              {config.popupChildren}
              {children}
              {close?.('close', P)}
            </P.Popup>
          )
          const placed = positioned ? (
            <P.Positioner {...config.positionerProps}>{popup}</P.Positioner>
          ) : viewport ? (
            <P.Viewport>{popup}</P.Viewport>
          ) : (
            popup
          )
          return writeRoot(
            {},
            <React.Fragment>
              <P.Trigger>Open</P.Trigger>
              {placed}
            </React.Fragment>,
            P,
          )
        },
      })
    })

    it.each([
      { name: 'the Portal path', portal: true },
      { name: 'in place', portal: false },
    ])('gives onOpenChange the same reasons on $name', async ({ portal }) => {
      const onOpenChange = vi.fn()
      const { user } = await render(
        <Scene portal={portal} rootProps={{ [change.prop]: onOpenChange }} />,
      )
      const open = () => openPopup(user)

      await open()
      await user.keyboard('[Escape]')
      await closedPopup()
      if (outsidePress) {
        await open()
        await user.click(outside())
        await closedPopup()
      }
      if (close) {
        await open()
        await user.click(byTestId('close'))
        await closedPopup()
      }

      expect(
        onOpenChange.mock.calls.map(([value, details]) => [change.opened(value), details.reason]),
      ).toEqual([
        [true, openReason],
        [false, 'escape-key'],
        ...(outsidePress
          ? [
              [true, openReason],
              [false, outsideReason],
            ]
          : []),
        ...(close
          ? [
              [true, openReason],
              [false, closeReason],
            ]
          : []),
      ])
    })

    describe('without showPopover', () => {
      const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'showPopover')

      beforeEach(() => {
        delete (HTMLElement.prototype as any).showPopover
      })

      afterEach(() => {
        if (original) Object.defineProperty(HTMLElement.prototype, 'showPopover', original)
      })

      it('keeps the placed element in place, with no popover attribute', async () => {
        const { user } = await render(<Scene />)
        await openPopup(user)
        const placed = byTestId(placedId(''))
        expect(placed).not.toHaveAttribute('popover')
        expect(byTestId('clip').contains(placed)).toBe(true)
        if (positioned) {
          expect(placed.style.position).toBe('fixed')
          expect(placed.style.zIndex).toBe('2147483000')
        }
      })
    })

    if (!positioned) {
      describe('modal side effects in place', () => {
        it('hides the siblings of each ancestor of the Popup, never the Popup, its trigger or a Toast viewport', async () => {
          const { user } = await render(<Scene toast="portal" />)
          expect(byTestId('before')).not.toHaveAttribute('aria-hidden')

          await openPopup(user)

          await waitFor(() => {
            expect(byTestId('before')).toHaveAttribute('aria-hidden', 'true')
          })
          expect(byTestId('after')).toHaveAttribute('aria-hidden', 'true')
          expect(byTestId('outside')).toHaveAttribute('aria-hidden', 'true')
          expect(byTestId('popup').closest('[aria-hidden="true"]')).toBe(null)
          expect(byTestId('trigger').closest('[aria-hidden="true"]')).toBe(null)
          expect(byTestId('toast-viewport').closest('[aria-hidden="true"]')).toBe(null)

          await user.keyboard('[Escape]')
          await waitFor(() => {
            expect(byTestId('before')).not.toHaveAttribute('aria-hidden')
          })
        })

        it('never hides the trigger of a Popup open from the start', async () => {
          await render(<Scene rootProps={{ defaultOpen: true }} />)

          await waitFor(() => {
            expect(byTestId('before')).toHaveAttribute('aria-hidden', 'true')
          })
          expect(byTestId('trigger').closest('[aria-hidden="true"]')).toBe(null)
          expect(byTestId('popup').closest('[aria-hidden="true"]')).toBe(null)
        })

        it('puts the focus trap guards beside the Popup', async () => {
          const { user } = await render(<Scene />)
          await openPopup(user)
          const popup = byTestId('popup')
          const guards = Array.from(popup.parentElement!.children).filter((child) =>
            child.hasAttribute('data-base-ui-focus-guard'),
          )
          expect(guards).toHaveLength(2)
          expect(guards[0].compareDocumentPosition(popup)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
          expect(guards[1].compareDocumentPosition(popup)).toBe(Node.DOCUMENT_POSITION_PRECEDING)

          await act(async () => byTestId('close').focus())
          await user.keyboard('[Tab]')

          await waitFor(() => {
            expect(popup.contains(document.activeElement)).toBe(true)
          })
        })

        it('locks the scroll while open and releases it after', async () => {
          const { user } = await render(<Scene />)
          await waitFor(() => {
            expect(isScrollLocked()).toBe(false)
          })

          await openPopup(user)
          await waitFor(() => {
            expect(isScrollLocked()).toBe(true)
          })

          await user.click(byTestId('close'))
          await waitFor(() => {
            expect(isScrollLocked()).toBe(false)
          })
        })
      })
    }

    describe.skipIf(isJSDOM)('in a browser', () => {
      it('opens the placed element in the top layer, a child of the element it is written in', async () => {
        const { user } = await render(<Scene />)
        const placed = byTestId(placedId(''))
        expect(isOpen(placed)).toBe(false)

        await openPopup(user)

        await waitFor(() => {
          expect(isOpen(placed)).toBe(true)
        })
        expect(placed).toHaveAttribute('popover', 'manual')
        expect(byTestId('clip').contains(placed)).toBe(true)
      })

      if (positioned) {
        it('resets the popover box in the Positioner style', async () => {
          const { user } = await render(<Scene />)
          await openPopup(user)
          await waitFor(() => {
            expect(isOpen(byTestId('positioner'))).toBe(true)
          })
          const computed = getComputedStyle(byTestId('positioner'))
          expect(computed.marginTop).toBe('0px')
          expect(computed.paddingTop).toBe('0px')
          expect(computed.borderTopWidth).toBe('0px')
          expect(computed.overflow).toBe('visible')
          expect(computed.backgroundColor).toBe('rgba(0, 0, 0, 0)')
        })
      } else {
        it('leaves the Popup box to the app', async () => {
          style?.remove()
          const { user } = await render(<Scene />)
          await openPopup(user)
          await waitFor(() => {
            expect(isOpen(byTestId(placedId('')))).toBe(true)
          })
          expect(byTestId(placedId('')).style.margin).toBe('')
          expect(getComputedStyle(byTestId(placedId(''))).borderTopStyle).toBe('solid')
        })

        it('shows the Backdrop just before its Popup', async () => {
          const { user } = await render(<Scene backdrop />)
          await openPopup(user)
          const backdrop = byTestId('backdrop')
          await waitFor(() => {
            expect(isOpen(backdrop)).toBe(true)
          })
          expect(backdrop).toHaveAttribute('popover', 'manual')
          const popup = byTestId('popup')
          await waitFor(() => {
            expect(popup.contains(atCenter(popup))).toBe(true)
          })
          // A Viewport covers the Backdrop.
          expect(document.elementFromPoint(4, 4)).toBe(viewport ? byTestId(placedId('')) : backdrop)
        })

        it('puts the internal backdrop of a modal Popup in the top layer below the Backdrop', async () => {
          const { user } = await render(<Scene backdrop />)
          await openPopup(user)
          const backdrop = byTestId('backdrop')
          await waitFor(() => {
            expect(isOpen(backdrop)).toBe(true)
          })
          const internal = Array.from(
            document.querySelectorAll<HTMLElement>('[role="presentation"][data-base-ui-inert]'),
          ).find((element) => element !== backdrop)!
          expect(isOpen(internal)).toBe(true)
          expect(internal.getBoundingClientRect().width).toBeGreaterThan(window.innerWidth / 2)
          expect(document.elementFromPoint(4, 4)).not.toBe(internal)
        })

        it('shows a toast added while it is open above its Backdrop, outside the aria-hidden marker', async () => {
          const { user } = await render(<Scene backdrop toast="in-place" />)
          await openPopup(user)
          await waitFor(() => {
            expect(isOpen(byTestId('backdrop'))).toBe(true)
          })
          await waitFor(() => {
            expect(byTestId('before')).toHaveAttribute('aria-hidden', 'true')
          })

          await act(async () => {
            toastManager.add({ title: 'Saved' })
          })

          const toast = await screen.findByTestId('toast')
          await waitFor(() => {
            expect(isOpen(byTestId('toast-viewport'))).toBe(true)
          })
          await waitFor(() => {
            expect(toast.contains(atCenter(toast))).toBe(true)
          })
          expect(byTestId('toast-viewport').closest('[aria-hidden="true"]')).toBe(null)
          expect(byTestId('toast-viewport')).toHaveAttribute('aria-live', 'polite')
          expect(opened(byTestId('trigger'))).toBe(true)
        })

        it('shows the Popup again above a Backdrop that binds after it, the focus kept', async () => {
          const { user, setProps } = await render(<Scene backdrop={false} />)
          await openPopup(user)
          const popup = byTestId('popup')
          await waitFor(() => {
            expect(isOpen(byTestId(placedId('')))).toBe(true)
          })
          await act(async () => byTestId('inside').focus())
          expect(byTestId('inside')).toHaveFocus()

          await setProps({ backdrop: true })

          const backdrop = byTestId('backdrop')
          await waitFor(() => {
            expect(isOpen(backdrop)).toBe(true)
          })
          await waitFor(() => {
            expect(popup.contains(atCenter(popup))).toBe(true)
          })
          expect(byTestId('inside')).toHaveFocus()
          expect(opened(byTestId('trigger'))).toBe(true)
        })
      }

      it('is not clipped by an ancestor with overflow hidden and a transform', async () => {
        const { user } = await render(<Scene />)
        await openPopup(user)
        const popup = byTestId('popup')
        await waitFor(() => {
          const box = popup.getBoundingClientRect()
          expect(box.top + box.height / 2).toBeGreaterThan(
            byTestId('clip').getBoundingClientRect().bottom,
          )
        })
        await waitFor(() => {
          expect(popup.contains(atCenter(popup))).toBe(true)
        })
      })

      it('hides the placed element after it closes', async () => {
        const { user } = await render(<Scene />)
        await openPopup(user)
        await waitFor(() => {
          expect(isOpen(byTestId(placedId('')))).toBe(true)
        })

        await user.keyboard('[Escape]')

        await waitFor(() => {
          expect(isOpen(byTestId(placedId('')))).toBe(false)
        })
      })

      if (nested) {
        it(`opens a ${name} written inside it in the top layer, above it`, async () => {
          const { user } = await render(<Scene inner="in-place" />)
          await openPopup(user)
          await waitFor(() => {
            expect(isOpen(byTestId(placedId('')))).toBe(true)
          })

          await (config.openNested ?? openFrom)(user, byTestId('inner-trigger'))

          const inner = byTestId('inner-popup')
          await waitFor(() => {
            expect(isOpen(byTestId(placedId('inner-')))).toBe(true)
          })
          expect(byTestId('popup').contains(byTestId(placedId('inner-')))).toBe(true)
          await waitFor(() => {
            expect(inner.contains(atCenter(inner))).toBe(true)
          })
        })

        it('closes only the innermost on Escape', async () => {
          const { user } = await render(<Scene inner="in-place" />)
          await openPopup(user)
          await openInner(user)

          await user.keyboard('[Escape]')

          await waitFor(() => {
            expect(opened(byTestId('inner-trigger'))).toBe(false)
          })
          await act(() => waitSingleFrame())
          expect(opened(byTestId('trigger'))).toBe(true)
          expect(byTestId('popup')).toBeVisible()
        })
      }

      if (outsidePress) {
        it('closes on an outside press', async () => {
          const onOpenChange = vi.fn()
          const { user } = await render(<Scene rootProps={{ [change.prop]: onOpenChange }} />)
          await openPopup(user)

          await user.click(outside())

          await waitFor(() => {
            expect(byTestId('popup')).not.toBeVisible()
          })
          await waitFor(() => {
            expect(onOpenChange.mock.calls.at(-1)?.[1].reason).toBe(outsideReason)
          })
        })
      }

      it('follows the trigger in DOM order', async () => {
        const { user } = await render(<Scene />)
        await openPopup(user)
        expect(
          byTestId('trigger').compareDocumentPosition(byTestId('popup')) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ).not.toBe(0)
      })

      if (focus) {
        it.each([
          { name: 'the Portal path', portal: true },
          { name: 'in place', portal: false },
        ])(
          'returns focus to the element focused before a controlled open, on $name',
          async ({ portal }) => {
            const { user, setProps } = await render(
              <Scene portal={portal} rootProps={{ open: false }} />,
            )
            const before = byTestId('before')
            await act(async () => before.focus())

            await setProps({ rootProps: { open: true } })
            await waitFor(() => {
              expect(byTestId('popup')).toBeVisible()
            })
            await user.click(byTestId('inside'))
            await setProps({ rootProps: { open: false } })
            await act(() => waitSingleFrame())

            await waitFor(() => {
              expect(before).toHaveFocus()
            })
          },
        )
      }

      if (nested) {
        it(`warns once when a portaled ${name} opens above an in-place one`, async () => {
          const warnings = collectWarnings()
          const { user } = await render(<Scene inner="portal" />)
          await openPopup(user)
          await openInner(user)
          await user.keyboard('[Escape]')
          await waitFor(() => {
            expect(opened(byTestId('inner-trigger'))).toBe(false)
          })
          await openInner(user)

          const mixing = warnings.filter((message) => message.includes('top layer'))
          expect(mixing).toHaveLength(1)
          expect(mixing[0]).toContain(`<${name}>`)
          expect(mixing[0]).toContain(`renders beneath <${name}>`)
        })

        it(`does not warn for two in-place ${name}s`, async () => {
          const warnings = collectWarnings()
          const { user } = await render(<Scene inner="in-place" />)
          await openPopup(user)
          await openInner(user)

          expect(warnings.filter((message) => message.includes('top layer'))).toHaveLength(0)
        })
      }
    })
  })
}
