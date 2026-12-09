import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { createEvent } from '@testing-library/dom'
import { Menu } from '../../src/menu'
import { DirectionProvider } from '../../src/direction-provider'
import { describeConformance } from './describeConformance'
import { act, fireEvent, flush, isJSDOM, render, screen, waitFor } from './helpers'

type TextDirection = 'ltr' | 'rtl'
// React's `SafeReact.captureOwnerStack` has no Vue counterpart.
const hasCaptureOwnerStack = false

async function flushMicrotasks() {
  for (let i = 0; i < 10; i += 1) {
    await Promise.resolve()
  }
  await flush()
}

/** `fireEvent.<name>(target, init)` of @testing-library/react: create the event, dispatch, flush. */
const fire = (name: string, target: Element, init?: object) =>
  fireEvent(target, (createEvent as any)[name](target, init))

describe('<Menu.SubmenuTrigger />', () => {
  beforeEach(() => {
    globalThis.BASE_UI_ANIMATIONS_DISABLED = true
  })

  async function waitForAnimationFrame() {
    await act(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => resolve())
        }),
    )
  }

  afterEach(waitForAnimationFrame)

  it.skipIf(isJSDOM).each(['Enter', 'Space'])(
    'keeps a hover-opened submenu open when pressing %s',
    async (key) => {
      const { user } = await render(() =>
        h(Menu.Root, null, () => [
          h(Menu.Trigger, null, () => 'Actions'),
          h(Menu.Portal, null, () =>
            h(Menu.Positioner, null, () =>
              h(Menu.Popup, { 'data-testid': 'parent-menu' }, () =>
                h(Menu.SubmenuRoot, null, () => [
                  h(Menu.SubmenuTrigger, null, () => 'More'),
                  h(Menu.Portal, null, () =>
                    h(Menu.Positioner, null, () =>
                      h(Menu.Popup, { 'data-testid': 'submenu' }, () =>
                        h(Menu.Item, null, () => 'Alpha'),
                      ),
                    ),
                  ),
                ]),
              ),
            ),
          ),
        ]),
      )

      await user.click(screen.getByRole('button', { name: 'Actions' }))
      const trigger = await screen.findByRole('menuitem', { name: 'More' })
      await user.hover(trigger)
      await screen.findByTestId('submenu')
      await waitFor(() => {
        expect(trigger).toHaveFocus()
      })

      await user.keyboard(`[${key}]`)
      await waitForAnimationFrame()

      expect(screen.getByTestId('submenu')).not.toBe(null)
      expect(screen.getByTestId('parent-menu')).not.toBe(null)
    },
  )

  it.skipIf(isJSDOM)('closes a touch-opened submenu on a second tap', async () => {
    const { user } = await render(() =>
      h(Menu.Root, { defaultOpen: true }, () =>
        h(Menu.Portal, null, () =>
          h(Menu.Positioner, null, () =>
            h(Menu.Popup, { 'data-testid': 'parent-menu' }, () =>
              h(Menu.SubmenuRoot, null, () => [
                h(Menu.SubmenuTrigger, null, () => 'More'),
                h(Menu.Portal, null, () =>
                  h(Menu.Positioner, null, () =>
                    h(Menu.Popup, { 'data-testid': 'submenu' }, () =>
                      h(Menu.Item, null, () => 'Alpha'),
                    ),
                  ),
                ),
              ]),
            ),
          ),
        ),
      ),
    )

    const trigger = screen.getByRole('menuitem', { name: 'More' })
    await user.pointer({ target: trigger, keys: '[TouchA]' })
    await screen.findByTestId('submenu')
    await waitForAnimationFrame()

    await user.pointer({ target: trigger, keys: '[TouchA]' })

    await waitFor(() => {
      expect(screen.queryByTestId('submenu')).toBe(null)
    })
    expect(screen.getByTestId('parent-menu')).not.toBe(null)
  })

  it('keeps a submenu open on direct trigger focus but closes it on guard return', async () => {
    const { user } = await render(() =>
      h(Menu.Root, null, () => [
        h(Menu.Trigger, null, () => 'Actions'),
        h(Menu.Portal, null, () =>
          h(Menu.Positioner, null, () =>
            h(Menu.Popup, { 'data-testid': 'parent-menu' }, () => [
              h(Menu.SubmenuRoot, null, () => [
                h(Menu.SubmenuTrigger, null, () => 'More'),
                h(Menu.Portal, null, () =>
                  h(Menu.Positioner, null, () =>
                    h(Menu.Popup, { 'data-testid': 'submenu' }, () =>
                      h(Menu.Item, null, () => 'Alpha'),
                    ),
                  ),
                ),
              ]),
              h(Menu.Item, null, () => 'Play Next'),
            ]),
          ),
        ),
      ]),
    )

    await user.keyboard('[Tab][Enter]')
    const trigger = screen.getByRole('menuitem', { name: 'More' })
    await waitFor(() => {
      expect(trigger).toHaveFocus()
    })
    await user.keyboard('[ArrowRight]')
    const item = screen.getByRole('menuitem', { name: 'Alpha' })
    await waitFor(() => {
      expect(item).toHaveFocus()
    })

    await act(async () => {
      trigger.focus()
    })
    await flushMicrotasks()
    expect(screen.getByTestId('submenu')).not.toBe(null)

    await act(async () => {
      item.focus()
    })

    const submenu = screen.getByTestId('submenu')
    const guard = submenu.parentElement?.querySelector<HTMLElement>(
      '[data-base-ui-focus-guard][data-type="inside"]',
    )
    expect(guard).toBeTruthy()

    await act(async () => {
      guard?.focus()
    })
    await waitFor(() => {
      expect(trigger).toHaveFocus()
    })

    await waitFor(() => {
      expect(screen.queryByTestId('submenu')).toBe(null)
    })
    expect(screen.getByTestId('parent-menu')).not.toBe(null)

    await user.keyboard('[ArrowDown]')
    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'Play Next' })).toHaveFocus()
    })
  })

  it.skipIf(isJSDOM)(
    'closes a submenu when its focus guard is in a shadow-root portal',
    async () => {
      const host = document.createElement('div')
      document.body.append(host)
      const shadowRoot = host.attachShadow({ mode: 'open' })

      try {
        const { user } = await render(() =>
          h(Menu.Root, null, () => [
            h(Menu.Trigger, null, () => 'Actions'),
            h(Menu.Portal, null, () =>
              h(Menu.Positioner, null, () =>
                h(Menu.Popup, { 'data-testid': 'parent-menu' }, () => [
                  h(Menu.SubmenuRoot, null, () => [
                    h(Menu.SubmenuTrigger, null, () => 'More'),
                    h(Menu.Portal, { container: shadowRoot }, () =>
                      h(Menu.Positioner, null, () =>
                        h(Menu.Popup, { 'data-testid': 'submenu' }, () =>
                          h(Menu.Item, null, () => 'Alpha'),
                        ),
                      ),
                    ),
                  ]),
                  h(Menu.Item, null, () => 'Play Next'),
                ]),
              ),
            ),
          ]),
        )

        await user.keyboard('[Tab][Enter]')
        const trigger = screen.getByRole('menuitem', { name: 'More' })
        await waitFor(() => {
          expect(trigger).toHaveFocus()
        })
        await user.keyboard('[ArrowRight]')
        await waitFor(() => {
          expect(shadowRoot.activeElement?.textContent).toBe('Alpha')
        })

        const submenu = shadowRoot.querySelector<HTMLElement>('[data-testid="submenu"]')
        const guard = submenu?.parentElement?.querySelector<HTMLElement>(
          '[data-base-ui-focus-guard][data-type="inside"]',
        )
        expect(guard).toBeTruthy()

        const item = shadowRoot.querySelector<HTMLElement>('[role="menuitem"]')
        await act(async () => {
          trigger.focus()
        })
        await flushMicrotasks()
        expect(shadowRoot.querySelector('[data-testid="submenu"]')).not.toBe(null)

        await act(async () => {
          item?.focus()
        })
        await act(async () => {
          guard?.focus()
        })
        await waitFor(() => {
          expect(trigger).toHaveFocus()
        })
        await waitFor(() => {
          expect(shadowRoot.querySelector('[data-testid="submenu"]')).toBe(null)
        })
        expect(screen.getByTestId('parent-menu')).not.toBe(null)

        await user.keyboard('[ArrowDown]')
        await waitFor(() => {
          expect(screen.getByRole('menuitem', { name: 'Play Next' })).toHaveFocus()
        })
      } finally {
        host.remove()
      }
    },
  )

  describeConformance(
    (props) =>
      h(Menu.Root, { open: true }, () =>
        h(Menu.Portal, null, () =>
          h(Menu.Positioner, null, () =>
            h(Menu.Popup, null, () =>
              h(Menu.SubmenuRoot, null, () => h(Menu.SubmenuTrigger, props)),
            ),
          ),
        ),
      ),
    () => ({
      refInstanceof: window.HTMLDivElement,
      button: true,
    }),
  )

  // Decision 99: the store's trigger registry is not public; the id is followed through the DOM
  // links between the submenu trigger and its popup.
  it('follows a submenu trigger id change', async () => {
    function App({ id }: { id: string }) {
      return h(Menu.Root, { open: true }, () =>
        h(Menu.Portal, null, () =>
          h(Menu.Positioner, null, () =>
            h(Menu.Popup, null, () =>
              h(Menu.SubmenuRoot, { open: true }, () => [
                h(Menu.SubmenuTrigger, { id }, () => 'More'),
                h(Menu.Portal, null, () =>
                  h(Menu.Positioner, null, () =>
                    h(Menu.Popup, { 'data-testid': 'submenu-popup' }, () =>
                      h(Menu.Item, null, () => 'Monthly'),
                    ),
                  ),
                ),
              ]),
            ),
          ),
        ),
      )
    }

    const { setProps } = await render(App, { id: 'first' })

    const submenuTrigger = screen.getByText('More')
    const submenuPopup = screen.getByTestId('submenu-popup')
    expect(submenuTrigger).toHaveAttribute('id', 'first')
    expect(submenuPopup).toHaveAttribute('aria-labelledby', 'first')
    expect(submenuTrigger).toHaveAttribute('aria-controls', submenuPopup.id)

    await setProps({ id: 'second' })

    expect(submenuTrigger).toHaveAttribute('id', 'second')
    expect(document.getElementById('first')).toBeNull()
    expect(submenuPopup).toHaveAttribute('aria-labelledby', 'second')
    expect(submenuTrigger).toHaveAttribute('aria-controls', submenuPopup.id)
  })

  it('throws when rendered outside Menu.SubmenuRoot', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      await expect(render(() => h(Menu.SubmenuTrigger))).rejects.toThrow(
        'Base UI: <Menu.SubmenuTrigger> must be placed in <Menu.SubmenuRoot>.',
      )
    } finally {
      errorSpy.mockRestore()
    }
  })

  it('throws when Menu.SubmenuRoot is rendered outside a menu', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      await expect(
        render(() => h(Menu.SubmenuRoot, null, () => h(Menu.SubmenuTrigger, null, () => 'More'))),
      ).rejects.toThrow('Base UI: MenuRootContext is missing.')
    } finally {
      errorSpy.mockRestore()
    }
  })

  function TestComponent({ direction = 'ltr' }: { direction: TextDirection }) {
    return h(DirectionProvider, { direction }, () =>
      h(Menu.Root, { open: true }, () => [
        h(Menu.Trigger, null, () => 'Open menu'),
        h(Menu.Portal, null, () =>
          h(Menu.Positioner, null, () =>
            h(Menu.Popup, null, () => [
              h(Menu.Item, null, () => '1'),
              h(Menu.SubmenuRoot, null, () => [
                h(Menu.SubmenuTrigger, null, () => '2'),
                h(Menu.Portal, null, () =>
                  h(Menu.Positioner, null, () =>
                    h(Menu.Popup, null, () => [
                      h(Menu.Item, null, () => '2.1'),
                      h(Menu.Item, null, () => '2.2'),
                    ]),
                  ),
                ),
              ]),
            ]),
          ),
        ),
      ]),
    )
  }

  it.each([
    { direction: 'ltr', openKey: 'ArrowRight' },
    { direction: 'rtl', openKey: 'ArrowLeft' },
  ] as const)(
    'opens the submenu with $openKey and highlights a single item in $direction direction',
    async ({ direction, openKey }) => {
      await render(() => TestComponent({ direction }))
      const submenuTrigger = screen.getByText('2')

      await fireEvent.focus(submenuTrigger)
      await fire('keyDown', submenuTrigger, { key: openKey })

      const submenuItems = await screen.findAllByRole('menuitem')
      const submenuItem1 = submenuItems.find((item) => item.textContent === '2.1')

      await waitFor(() => {
        expect(submenuItem1).toHaveFocus()
      })

      // Only the first submenu item is highlighted; no other submenu or parent menu item is.
      const highlightedItems = screen
        .getAllByRole('menuitem')
        .filter((item) => item.hasAttribute('data-highlighted'))
      expect(highlightedItems).toEqual([submenuItem1])
    },
  )

  it('sets tabIndex to 0 on the submenu trigger after opening the submenu with a keydown event', async () => {
    await render(() => TestComponent({ direction: 'ltr' }))
    const submenuTrigger = screen.getByText('2')

    await fireEvent.focus(submenuTrigger)
    await fire('keyDown', submenuTrigger, { key: 'ArrowRight' })

    await waitFor(() => {
      expect(submenuTrigger).toHaveAttribute('tabIndex', '0')
    })
  })

  it('uses the label prop for text navigation', async () => {
    const { user } = await render(() =>
      h(Menu.Root, { open: true }, () =>
        h(Menu.Portal, null, () =>
          h(Menu.Positioner, null, () =>
            h(Menu.Popup, null, () => [
              h(Menu.Item, null, () => 'Alpha'),
              h(Menu.SubmenuRoot, null, () => [
                h(
                  Menu.SubmenuTrigger,
                  { 'data-testid': 'submenu-trigger', label: 'Reports' },
                  () => 'More',
                ),
                h(Menu.Portal, null, () =>
                  h(Menu.Positioner, null, () =>
                    h(Menu.Popup, null, () => h(Menu.Item, null, () => 'Monthly')),
                  ),
                ),
              ]),
            ]),
          ),
        ),
      ),
    )

    await fireEvent.focus(screen.getByText('Alpha'))
    await user.keyboard('r')

    await waitFor(() => {
      expect(screen.getByTestId('submenu-trigger')).toHaveFocus()
    })
  })

  describe('prop: disabled', () => {
    it('should render with disabled attributes when disabled prop is set', async () => {
      await render(() =>
        h(Menu.Root, { open: true }, () => [
          h(Menu.Trigger, null, () => 'Open menu'),
          h(Menu.Portal, null, () =>
            h(Menu.Positioner, null, () =>
              h(Menu.Popup, null, () => [
                h(Menu.Item, null, () => '1'),
                h(Menu.SubmenuRoot, null, () => [
                  h(Menu.SubmenuTrigger, { disabled: true }, () => 'Open submenu'),
                  h(Menu.Portal, null, () =>
                    h(Menu.Positioner, null, () =>
                      h(Menu.Popup, { 'data-testid': 'submenu-popup' }, () => [
                        h(Menu.Item, null, () => '2.1'),
                        h(Menu.Item, null, () => '2.2'),
                      ]),
                    ),
                  ),
                ]),
              ]),
            ),
          ),
        ]),
      )

      const submenuTrigger = screen.getByRole('menuitem', { name: 'Open submenu' })

      expect(submenuTrigger).toHaveAttribute('data-disabled')
      expect(submenuTrigger).toHaveAttribute('aria-disabled', 'true')
    })

    it('does not open on hover when disabled', async () => {
      const { user } = await render(() =>
        h(Menu.Root, { open: true }, () => [
          h(Menu.Trigger, null, () => 'Open menu'),
          h(Menu.Portal, null, () =>
            h(Menu.Positioner, null, () =>
              h(Menu.Popup, null, () => [
                h(Menu.Item, null, () => '1'),
                h(Menu.SubmenuRoot, null, () => [
                  h(Menu.SubmenuTrigger, { disabled: true, delay: 0 }, () => 'Open submenu'),
                  h(Menu.Portal, null, () =>
                    h(Menu.Positioner, null, () =>
                      h(Menu.Popup, { 'data-testid': 'submenu-popup' }, () => [
                        h(Menu.Item, null, () => '2.1'),
                        h(Menu.Item, null, () => '2.2'),
                      ]),
                    ),
                  ),
                ]),
              ]),
            ),
          ),
        ]),
      )

      const submenuTrigger = screen.getByRole('menuitem', { name: 'Open submenu' })

      await user.hover(submenuTrigger)

      expect(screen.queryByTestId('submenu-popup')).toBe(null)
    })

    it('should warn when a disabled element is detected via render prop with JSX element', async () => {
      const warnSpy = vi
        .spyOn(console, 'warn')
        .mockName('console.warn')
        .mockImplementation(() => {})
      await render(() =>
        h(Menu.Root, { open: true }, () => [
          h(Menu.Trigger, null, () => 'Open menu'),
          h(Menu.Portal, null, () =>
            h(Menu.Positioner, null, () =>
              h(Menu.Popup, null, () => [
                h(Menu.Item, null, () => '1'),
                h(Menu.SubmenuRoot, null, () =>
                  h(
                    Menu.SubmenuTrigger,
                    { nativeButton: true, render: h('button', { type: 'button', disabled: true }) },
                    () => 'Open submenu',
                  ),
                ),
              ]),
            ),
          ),
        ]),
      )

      expect(warnSpy).toHaveBeenCalledTimes(1)
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining(
          'Base UI: A disabled element was detected on <Menu.SubmenuTrigger>. To properly disable the trigger, use the `disabled` prop on the component instead of setting it on the rendered element.',
        ),
      )
      expect(warnSpy.mock.lastCall?.[0]).not.toContain('undefined')
    })

    // React-only: depends on `SafeReact.captureOwnerStack`, which has no Vue equivalent.
    it.skipIf(!hasCaptureOwnerStack)(
      'warns without an owner stack when React cannot provide one',
      async () => {},
    )

    it.skipIf(!isJSDOM)('does not inspect rendered disabled elements in production', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const originalNodeEnv = process.env.NODE_ENV
      process.env.NODE_ENV = 'production'

      try {
        await render(() =>
          h(Menu.Root, { open: true }, () =>
            h(Menu.Portal, null, () =>
              h(Menu.Positioner, null, () =>
                h(Menu.Popup, null, () =>
                  h(Menu.SubmenuRoot, null, () =>
                    h(
                      Menu.SubmenuTrigger,
                      {
                        nativeButton: true,
                        render: h('button', { type: 'button', disabled: true }),
                      },
                      () => 'Open submenu',
                    ),
                  ),
                ),
              ),
            ),
          ),
        )

        expect(warnSpy).not.toHaveBeenCalled()
      } finally {
        process.env.NODE_ENV = originalNodeEnv
      }
    })
  })
})
