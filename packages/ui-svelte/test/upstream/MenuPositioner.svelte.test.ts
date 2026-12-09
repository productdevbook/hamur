import { describe, expect, it, vi } from 'vitest'
import { Menu } from '../../src/menu'
import { describeConformance } from './describeConformance'
import { act, defineComponent, h, isJSDOM, render, screen, waitFor } from './helpers'
import './popupFocusPropsTests.svelte' // registers toBeInaccessible
import { positionerConformanceTests } from './positionerConformanceTests.svelte'

const flushMicrotasks = () => act(async () => {})

const text = (value: string) => () => value

const Trigger = defineComponent((props) => () => {
  const { children, ...rest } = props
  return h(
    Menu.Trigger,
    { ...rest, render: (renderProps: any) => h('div', renderProps), nativeButton: false },
    children,
  )
})

describe('<Menu.Positioner />', () => {
  // Decision 91: a Positioner without its Portal renders in place, no throw.
  it.skip('throws when rendered outside Menu.Portal', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      await expect(
        render(() => h(Menu.Root, { open: true }, () => h(Menu.Positioner))),
      ).rejects.toThrow('Base UI: <Menu.Portal> is missing.')
    } finally {
      errorSpy.mockRestore()
    }
  })

  // Not ported: Menu.FilterProvider / Menu.Input (filter menu)
  it.skip('enables lazy flipping for a filter menu', async () => {})

  // Decision 74 (internals): upstream spied on `useAnchorPositioning`, which the primitive no longer
  // calls. These read the side the browser places the popup on (`data-side` of the positioner).
  describe.skipIf(isJSDOM)('placement', () => {
    const fixedAt = (left: number, top: number) =>
      `position: fixed; left: ${left}px; top: ${top}px; width: 10px; height: 10px`
    const sideOf = () => screen.getByTestId('placed').getAttribute('data-side')
    const settled = async () => {
      await flushMicrotasks()
      await waitFor(() => {
        expect(screen.getByTestId('placed').style.transform).not.toBe('')
      })
    }

    const PlacedMenu = defineComponent((rawProps) => {
      const props = rawProps as {
        submenu: boolean
        anchorLeft: number
        popupWidth: number
        collisionAvoidance?: Record<string, unknown>
      }
      let anchor = $state.raw<HTMLElement | null>(null)
      const handleRef = (element: any) => {
        anchor = element
      }
      const placed = () =>
        h(
          Menu.Positioner,
          {
            'data-testid': 'placed',
            side: 'right',
            anchor: anchor,
            collisionAvoidance: props.collisionAvoidance,
          },
          () =>
            h(Menu.Popup, { style: `width: ${props.popupWidth}px` }, () =>
              h(Menu.Item, null, text('Item')),
            ),
        )
      return () =>
        h('div', null, [
          h('div', {
            style: fixedAt(props.anchorLeft, window.innerHeight / 2),
            ref: handleRef,
          }),
          h(Menu.Root, { open: true }, () => [
            h(Menu.Trigger, null, text('Actions')),
            h(Menu.Portal, null, () =>
              props.submenu
                ? h(Menu.Positioner, null, () =>
                    h(Menu.Popup, null, () =>
                      h(Menu.SubmenuRoot, { open: true }, () => [
                        h(Menu.SubmenuTrigger, null, text('More')),
                        h(Menu.Portal, null, placed),
                      ]),
                    ),
                  )
                : placed(),
            ),
          ]),
        ])
    })

    const wide = () => ({
      anchorLeft: Math.round(window.innerWidth * 0.5),
      popupWidth: Math.round(window.innerWidth * 0.8),
    })
    const overflowingRight = () => ({
      anchorLeft: Math.round(window.innerWidth * 0.7),
      popupWidth: Math.round(window.innerWidth * 0.5),
    })

    it('flips a submenu to the other side of its anchor when it overflows', async () => {
      await render(() => h(PlacedMenu, { submenu: true, ...overflowingRight() }))
      await settled()
      expect(sideOf()).toBe('left')
    })

    it('uses the popup default for a submenu: falls back to the cross axis when neither side fits', async () => {
      await render(() => h(PlacedMenu, { submenu: true, ...wide() }))
      await settled()
      expect(['top', 'bottom']).toContain(sideOf())
    })

    it('keeps a root menu on its side when neither side fits', async () => {
      await render(() => h(PlacedMenu, { submenu: false, ...wide() }))
      await settled()
      expect(['left', 'right']).toContain(sideOf())
    })

    it('uses the collisionAvoidance prop over the default', async () => {
      await render(() =>
        h(PlacedMenu, {
          submenu: true,
          ...overflowingRight(),
          collisionAvoidance: { side: 'none', align: 'none' },
        }),
      )
      await settled()
      expect(sideOf()).toBe('right')
    })

    it('re-evaluates a plain menu flip when its content shrinks', async () => {
      let items = $state.raw(6)
      let anchor = $state.raw<HTMLElement | null>(null)
      const handleRef = (element: any) => {
        anchor = element
      }
      await render(() =>
        h('div', null, [
          h('div', {
            style: fixedAt(40, window.innerHeight - 100),
            ref: handleRef,
          }),
          h(Menu.Root, { open: true }, () => [
            h(Menu.Trigger, null, text('Actions')),
            h(Menu.Portal, null, () =>
              h(Menu.Positioner, { 'data-testid': 'placed', side: 'bottom', anchor: anchor }, () =>
                h(Menu.Popup, null, () =>
                  Array.from({ length: items }, (_, index) =>
                    h(Menu.Item, { style: 'display: block; height: 40px' }, text(`${index}`)),
                  ),
                ),
              ),
            ),
          ]),
        ]),
      )
      await settled()
      expect(sideOf()).toBe('top')

      items = 1
      await waitFor(() => {
        expect(sideOf()).toBe('bottom')
      })
    })
  })

  describeConformance(
    (props) =>
      h(Menu.Root, { open: true }, () => h(Menu.Portal, null, () => h(Menu.Positioner, props))),
    () => ({ refInstanceof: window.HTMLDivElement }),
  )

  describe('layout viewport', () => {
    // Not ported: ContextMenu
    it.skip('uses the layout viewport for a root context menu', async () => {})

    // Not ported: ContextMenu
    it.skip('disables cross-axis shifting when side collision avoidance is flip', async () => {})

    // Not ported: ContextMenu
    it.skip('preserves explicit context-menu placement and offsets', async () => {})

    // Not ported: ContextMenu
    it.skip('uses the visual viewport for a context menu submenu', async () => {})
  })

  it('closes an open submenu with a sibling reason when its controlled parent closes', async () => {
    const onSubmenuOpenChange = vi.fn()
    let open = $state(true)

    const Test = defineComponent(() => {
      return () =>
        h(Menu.Root, { open: open }, () => [
          h(Menu.Trigger, null, text('Open')),
          h(Menu.Portal, { keepMounted: true }, () =>
            h(Menu.Positioner, null, () =>
              h(Menu.Popup, null, () =>
                h(
                  Menu.SubmenuRoot,
                  { defaultOpen: true, onOpenChange: onSubmenuOpenChange },
                  () => [
                    h(Menu.SubmenuTrigger, null, text('More')),
                    h(Menu.Portal, null, () =>
                      h(Menu.Positioner, null, () =>
                        h(Menu.Popup, { 'data-testid': 'submenu-popup' }),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ])
    })

    await render(() => h(Test))
    expect(screen.queryByTestId('submenu-popup')).not.toBe(null)

    await act(async () => {
      open = false
    })

    await waitFor(() => {
      expect(onSubmenuOpenChange.mock.lastCall?.[0]).toBe(false)
    })
    expect(onSubmenuOpenChange.mock.lastCall?.[1].reason).toBe('sibling-open')
  })

  describe.skipIf(isJSDOM)('prop: anchor', () => {
    it('should be placed near the specified element when a ref is passed', async () => {
      const TestComponent = defineComponent(() => {
        const anchor: { current: HTMLDivElement | null } = { current: null }

        return () =>
          h('div', { style: 'margin: 50px' }, [
            h(Menu.Root, { open: true }, () =>
              h(Menu.Portal, null, () =>
                h(
                  Menu.Positioner,
                  {
                    side: 'bottom',
                    align: 'start',
                    anchor,
                    arrowPadding: 0,
                    'data-testid': 'positioner',
                  },
                  () =>
                    h(Menu.Popup, null, () => [
                      h(Menu.Item, null, text('1')),
                      h(Menu.Item, null, text('2')),
                    ]),
                ),
              ),
            ),
            h('div', {
              'data-testid': 'anchor',
              style: 'margin-top: 100px',
              ref: (element: HTMLDivElement | null) => {
                anchor.current = element
              },
            }),
          ])
      })

      await render(() => h(TestComponent))

      const positioner = screen.getByTestId('positioner')
      const anchor = screen.getByTestId('anchor')

      const anchorPosition = anchor.getBoundingClientRect()

      await flushMicrotasks()

      expect(positioner.style.getPropertyValue('transform')).toBe(
        `translate(${anchorPosition.left}px, ${anchorPosition.bottom}px)`,
      )
    })

    it('should be placed near the specified element when an element is passed', async () => {
      const TestComponent = defineComponent(() => {
        let anchor = $state.raw<HTMLDivElement | null>(null)
        const handleRef = (element: any) => {
          anchor = element
        }

        return () =>
          h('div', { style: 'margin: 50px' }, [
            h(Menu.Root, { open: true }, () =>
              h(Menu.Portal, null, () =>
                h(
                  Menu.Positioner,
                  {
                    side: 'bottom',
                    align: 'start',
                    anchor: anchor,
                    arrowPadding: 0,
                    'data-testid': 'positioner',
                  },
                  () =>
                    h(Menu.Popup, null, () => [
                      h(Menu.Item, null, text('1')),
                      h(Menu.Item, null, text('2')),
                    ]),
                ),
              ),
            ),
            h('div', {
              'data-testid': 'anchor',
              style: 'margin-top: 100px',
              ref: handleRef,
            }),
          ])
      })

      await render(() => h(TestComponent))

      const positioner = screen.getByTestId('positioner')
      const anchor = screen.getByTestId('anchor')

      const anchorPosition = anchor.getBoundingClientRect()

      await flushMicrotasks()

      expect(positioner.style.getPropertyValue('transform')).toBe(
        `translate(${anchorPosition.left}px, ${anchorPosition.bottom}px)`,
      )
    })

    it('should be placed near the specified element when a function returning an element is passed', async () => {
      const TestComponent = defineComponent(() => {
        let anchor = $state.raw<HTMLDivElement | null>(null)
        const handleRef = (element: any) => {
          anchor = element
        }

        const getAnchor = () => anchor

        return () =>
          h('div', { style: 'margin: 50px' }, [
            h(Menu.Root, { open: true }, () =>
              h(Menu.Portal, null, () =>
                h(
                  Menu.Positioner,
                  {
                    side: 'bottom',
                    align: 'start',
                    anchor: getAnchor,
                    arrowPadding: 0,
                    'data-testid': 'positioner',
                  },
                  () =>
                    h(Menu.Popup, null, () => [
                      h(Menu.Item, null, text('1')),
                      h(Menu.Item, null, text('2')),
                    ]),
                ),
              ),
            ),
            h('div', {
              'data-testid': 'anchor',
              style: 'margin-top: 100px',
              ref: handleRef,
            }),
          ])
      })

      await render(() => h(TestComponent))

      const positioner = screen.getByTestId('positioner')
      const anchor = screen.getByTestId('anchor')

      const anchorPosition = anchor.getBoundingClientRect()

      await flushMicrotasks()

      expect(positioner.style.getPropertyValue('transform')).toBe(
        `translate(${anchorPosition.left}px, ${anchorPosition.bottom}px)`,
      )
    })

    it('should be placed at the specified position', async () => {
      const boundingRect = {
        x: 200,
        y: 100,
        top: 100,
        left: 200,
        bottom: 100,
        right: 200,
        height: 0,
        width: 0,
        toJSON: () => {},
      }

      const virtualElement = { getBoundingClientRect: () => boundingRect }

      await render(() =>
        h(Menu.Root, { open: true }, () =>
          h(Menu.Portal, null, () =>
            h(
              Menu.Positioner,
              {
                side: 'bottom',
                align: 'start',
                anchor: virtualElement,
                arrowPadding: 0,
                'data-testid': 'positioner',
              },
              () =>
                h(Menu.Popup, null, () => [
                  h(Menu.Item, null, text('1')),
                  h(Menu.Item, null, text('2')),
                ]),
            ),
          ),
        ),
      )

      const positioner = screen.getByTestId('positioner')
      expect(positioner.style.getPropertyValue('transform')).toBe(`translate(200px, 100px)`)
    })

    it('should accept a non-memoized function as an anchor', async () => {
      const TestComponent = defineComponent(() => {
        return () =>
          h('div', { style: 'margin: 50px' }, [
            h(Menu.Root, { open: true }, () =>
              h(Menu.Portal, null, () =>
                h(
                  Menu.Positioner,
                  {
                    side: 'bottom',
                    align: 'start',
                    anchor: () => null,
                    arrowPadding: 0,
                    'data-testid': 'positioner',
                  },
                  () =>
                    h(Menu.Popup, null, () => [
                      h(Menu.Item, null, text('1')),
                      h(Menu.Item, null, text('2')),
                    ]),
                ),
              ),
            ),
          ])
      })

      await render(() => h(TestComponent))

      expect(screen.getByTestId('positioner')).toBeInTheDocument()
      expect(screen.getAllByRole('menuitem')).toHaveLength(2)
    })

    it('should react to the anchor changing from a ref to undefined and back', async () => {
      const TestComponent = defineComponent(() => {
        const anchorRef: { current: HTMLDivElement | null } = { current: null }
        let currentAnchor = $state.raw<typeof anchorRef | undefined>(anchorRef)

        return () =>
          h('div', { style: 'margin: 50px' }, [
            h(
              'button',
              { type: 'button', onclick: () => (currentAnchor = undefined) },
              'undefined',
            ),
            h('button', { type: 'button', onclick: () => (currentAnchor = anchorRef) }, 'ref'),
            h(Menu.Root, { open: true }, () => [
              h(Menu.Trigger, null, text('trigger')),
              h(Menu.Portal, null, () =>
                h(
                  Menu.Positioner,
                  {
                    side: 'bottom',
                    align: 'start',
                    anchor: currentAnchor,
                    arrowPadding: 0,
                    'data-testid': 'positioner',
                  },
                  () =>
                    h(Menu.Popup, null, () => [
                      h(Menu.Item, null, text('1')),
                      h(Menu.Item, null, text('2')),
                    ]),
                ),
              ),
            ]),
            h('div', {
              'data-testid': 'anchor',
              style: 'margin-top: 100px; width: 10px; height: 10px',
              ref: (element: HTMLDivElement | null) => {
                anchorRef.current = element
              },
            }),
          ])
      })

      const { user } = await render(() => h(TestComponent))

      const positioner = screen.getByTestId('positioner')
      const anchorElement = screen.getByTestId('anchor')

      const setUndefinedButton = screen.getByRole('button', { name: 'undefined' })
      const setRefButton = screen.getByRole('button', { name: 'ref' })
      const trigger = screen.getByRole('button', { name: 'trigger' })

      let anchorRect = anchorElement.getBoundingClientRect()
      await flushMicrotasks()
      expect(positioner.style.getPropertyValue('transform')).toBe(
        `translate(${anchorRect.left}px, ${anchorRect.bottom}px)`,
      )

      await user.click(setUndefinedButton)
      await flushMicrotasks()

      const triggerRect = trigger.getBoundingClientRect()
      expect(positioner.style.getPropertyValue('transform')).toBe(
        `translate(${Math.floor(triggerRect.left)}px, ${triggerRect.bottom}px)`,
      )

      await user.click(setRefButton)
      await flushMicrotasks()

      anchorRect = anchorElement.getBoundingClientRect()
      expect(positioner.style.getPropertyValue('transform')).toBe(
        `translate(${anchorRect.left}px, ${anchorRect.bottom}px)`,
      )
    })
  })

  describe.skipIf(isJSDOM)('prop: keepMounted', () => {
    // The helpers `render` unmounts after each test, replacing vitest-browser-react's cleanup.

    it('when keepMounted=true, should keep the content mounted when closed', async () => {
      const { userEvent: user } = await import('vitest/browser')

      await render(() =>
        h(Menu.Root, { modal: false }, () => [
          h(Menu.Trigger, null, text('Toggle')),
          h(Menu.Portal, { keepMounted: true }, () =>
            h(Menu.Positioner, null, () =>
              h(Menu.Popup, null, () => [
                h(Menu.Item, null, text('1')),
                h(Menu.Item, null, text('2')),
              ]),
            ),
          ),
        ]),
      )

      const trigger = screen.getByRole('button', { name: 'Toggle' })

      expect(screen.queryByRole('menu', { hidden: true })).not.toBe(null)
      expect(screen.queryByRole('menu', { hidden: true })).toBeInaccessible()

      await user.click(trigger, { delay: 20 })
      await waitFor(() => {
        expect(screen.queryByRole('menu', { hidden: false })).not.toBe(null)
      })
      expect(screen.queryByRole('menu', { hidden: false })).not.toBeInaccessible()

      await user.click(trigger, { delay: 20 })
      await waitFor(() => {
        expect(screen.queryByRole('menu', { hidden: true })).not.toBe(null)
      })
      await waitFor(() => {
        expect(screen.queryByRole('menu', { hidden: true })).toBeInaccessible()
      })
    })

    it('when keepMounted=false, should unmount the content when closed', async () => {
      const { userEvent: user } = await import('vitest/browser')

      await render(() =>
        h(Menu.Root, { modal: false }, () => [
          h(Menu.Trigger, null, text('Toggle')),
          h(Menu.Portal, { keepMounted: false }, () =>
            h(Menu.Positioner, null, () =>
              h(Menu.Popup, null, () => [
                h(Menu.Item, null, text('1')),
                h(Menu.Item, null, text('2')),
              ]),
            ),
          ),
        ]),
      )

      const trigger = screen.getByRole('button', { name: 'Toggle' })

      expect(screen.queryByRole('menu', { hidden: true })).toBe(null)

      await user.click(trigger, { delay: 20 })
      await flushMicrotasks()
      await waitFor(() => {
        expect(screen.queryByRole('menu', { hidden: false })).not.toBe(null)
      })
      expect(screen.queryByRole('menu', { hidden: false })).not.toBeInaccessible()

      await user.click(trigger, { delay: 20 })
      await waitFor(() => {
        expect(screen.queryByRole('menu', { hidden: true })).toBe(null)
      })
    })
  })

  describe.skipIf(isJSDOM)('Menubar parent', () => {
    // Not ported: Menubar
    it.skip('uses bottom as the default side when the menubar is horizontal', async () => {})

    // Not ported: Menubar
    it.skip('uses inline-end as the default side when the menubar is vertical', async () => {})
  })

  positionerConformanceTests({
    render,
    viewport: true,
    createComponent: ({ root, trigger, positioner, popup, viewport }) =>
      h(Menu.Root, root, () => [
        h(Trigger, trigger, text('Trigger')),
        h(Menu.Portal, null, () =>
          h(Menu.Positioner, positioner, () =>
            h(Menu.Popup, popup, () =>
              viewport ? h(Menu.Viewport, null, text('Popup')) : 'Popup',
            ),
          ),
        ),
      ]),
  })
})
