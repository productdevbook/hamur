import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { Fragment, defineComponent, h, shallowRef } from 'vue'
import { DirectionProvider } from '../../src/direction-provider'
import { Menu } from '../../src/menu'
import { act, render, screen, waitFor } from './helpers'

const text = (value: string) => () => value

/** Resets the browser pointer state that persists between browser tests. */
async function resetBrowserPointer() {
  const { isJSDOM } = await import('./helpers')
  if (!isJSDOM) {
    const { userEvent } = await import('vitest/browser')
    await userEvent.unhover(document.body)
  }
}

const Popup = defineComponent({
  name: 'Popup',
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    return () =>
      h(Menu.Portal, attrs, () =>
        h(Menu.Positioner, { anchor: document.body }, () => h(Menu.Popup, null, slots.default)),
      )
  },
})

const Submenu = defineComponent({
  name: 'Submenu',
  inheritAttrs: false,
  props: {
    label: { type: String, required: true },
    openOnHover: { type: Boolean, default: false },
  },
  setup(props, { attrs, slots }) {
    return () =>
      h(Menu.SubmenuRoot, attrs, () => [
        h(Menu.SubmenuTrigger, { openOnHover: props.openOnHover, delay: 0 }, text(props.label)),
        h(Menu.Portal, null, () =>
          h(Menu.Positioner, null, () => h(Menu.Popup, null, slots.default)),
        ),
      ])
  },
})

describe('<Menu.Root /> without a trigger', () => {
  beforeEach(resetBrowserPointer)
  beforeEach(() => {
    ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true
  })

  async function focusItem(name: string) {
    const item = await screen.findByRole('menuitem', { name })
    await act(async () => item.focus())
    return item
  }

  describe.each(['ltr', 'rtl'] as const)('%s', (direction) => {
    it.each([false, true])(
      'keeps nested Escape and focus local, keepMounted=%s',
      async (keepMounted) => {
        const changed = vi.fn()
        const { user } = await render(() =>
          h(DirectionProvider, { direction }, () =>
            h(Menu.Root, { defaultOpen: true, modal: false, onOpenChange: changed }, () =>
              h(Popup, { keepMounted }, () =>
                h(Submenu, { label: 'More' }, () => h(Menu.Item, null, text('Leaf'))),
              ),
            ),
          ),
        )
        const more = await focusItem('More')
        const root = screen.getByRole('menu')
        const openKey = direction === 'rtl' ? '{ArrowLeft}' : '{ArrowRight}'
        await user.keyboard(openKey)
        await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Leaf' })).toHaveFocus())
        expect(changed).not.toHaveBeenCalled()
        expect(root).toHaveAttribute('data-open')

        await user.keyboard('{Escape}')
        await waitFor(() => expect(screen.queryByRole('menuitem', { name: 'Leaf' })).toBeNull())
        expect(more).toHaveFocus()
        expect(changed).not.toHaveBeenCalled()
        await user.keyboard('{Escape}')
        await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
        expect(changed).toHaveBeenCalledExactlyOnceWith(
          false,
          expect.objectContaining({ reason: 'escape-key' }),
        )
        expect(root.isConnected).toBe(keepMounted)
      },
    )
  })

  it.each([false, true])(
    'supports an external anchor across reopen, keepMounted=%s',
    async (keepMounted) => {
      const changed = vi.fn()
      const Demo = defineComponent({
        setup() {
          const anchor = shallowRef<HTMLButtonElement | null>(null)
          return () =>
            h(Fragment, [
              h(
                'button',
                {
                  type: 'button',
                  onClick: (event: MouseEvent) => {
                    anchor.value = event.currentTarget as HTMLButtonElement
                  },
                },
                'Open',
              ),
              h(
                Menu.Root,
                {
                  open: Boolean(anchor.value),
                  onOpenChange: (open: boolean, details: any) => {
                    changed(open, details.reason)
                    if (!open) {
                      anchor.value = null
                    }
                  },
                },
                () =>
                  h(Menu.Portal, { keepMounted }, () =>
                    h(Menu.Positioner, { anchor: anchor.value }, () =>
                      h(Menu.Popup, null, () =>
                        h(Submenu, { label: 'More' }, () => h(Menu.Item, null, text('Nested'))),
                      ),
                    ),
                  ),
              ),
            ])
        },
      })
      const { user } = await render(() => h(Demo))
      const anchor = screen.getByRole('button', { name: 'Open' })
      // Open the submenu before the parent's deferred focus runs, then honor any frame
      // cancellations so stale parent work cannot mask a canceled submenu focus request.
      const frameCallbacks = new Map<number, FrameRequestCallback>()
      let frameId = 0
      const requestFrame = vi
        .spyOn(window, 'requestAnimationFrame')
        .mockImplementation((callback) => {
          frameId += 1
          frameCallbacks.set(frameId, callback)
          return frameId
        })
      const cancelFrame = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
        frameCallbacks.delete(id)
      })
      onTestFinished(() => {
        requestFrame.mockRestore()
        cancelFrame.mockRestore()
      })

      async function advanceFrame() {
        await act(async () => {
          for (const [id, callback] of Array.from(frameCallbacks)) {
            if (frameCallbacks.delete(id)) {
              callback(performance.now())
            }
          }
        })
      }

      async function openAndSelect() {
        await user.click(anchor)
        await focusItem('More')
        await user.keyboard('{ArrowRight}')
        const nested = await screen.findByRole('menuitem', { name: 'Nested' })
        await advanceFrame()
        await advanceFrame()
        await waitFor(() => expect(nested).toHaveFocus())
        expect(changed).not.toHaveBeenCalled()
        await user.click(nested)
        await advanceFrame()
        await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
        expect(changed).toHaveBeenCalledExactlyOnceWith(false, 'item-press')
        await waitFor(() => expect(anchor).toHaveFocus())
        changed.mockClear()
      }
      await openAndSelect()
      await openAndSelect()
    },
  )

  it.each(['click', 'hover'] as const)(
    'closes a sibling submenu without closing the root on %s',
    async (method) => {
      const changed = vi.fn()
      const firstChanged = vi.fn()
      const { user } = await render(() =>
        h(Menu.Root, { defaultOpen: true, modal: false, onOpenChange: changed }, () =>
          h(Popup, null, () => [
            h(
              Submenu,
              { label: 'First', onOpenChange: firstChanged, openOnHover: method === 'hover' },
              () => h(Menu.Item, null, text('First item')),
            ),
            h(Submenu, { label: 'Second', openOnHover: method === 'hover' }, () =>
              h(Menu.Item, null, text('Second item')),
            ),
          ]),
        ),
      )
      await user[method](await focusItem('First'))
      await screen.findByRole('menuitem', { name: 'First item' })
      firstChanged.mockClear()
      await user[method](screen.getByRole('menuitem', { name: 'Second' }))
      await screen.findByRole('menuitem', { name: 'Second item' })
      await waitFor(() => expect(screen.queryByRole('menuitem', { name: 'First item' })).toBeNull())
      expect(firstChanged).toHaveBeenCalledExactlyOnceWith(
        false,
        expect.objectContaining({
          reason: expect.stringMatching(
            method === 'hover' ? /^(trigger-hover|sibling-open)$/ : /^sibling-open$/,
          ),
        }),
      )
      expect(changed).not.toHaveBeenCalled()
    },
  )

  it('keeps an initially open submenu attached to the root', async () => {
    const changed = vi.fn()
    const completed = vi.fn()
    await render(() =>
      h(Menu.Root, { defaultOpen: true, modal: false, onOpenChange: changed }, () =>
        h(Popup, null, () =>
          h(Submenu, { label: 'More', defaultOpen: true, onOpenChangeComplete: completed }, () =>
            h(Menu.Item, null, text('Nested')),
          ),
        ),
      ),
    )
    await waitFor(() => expect(completed).toHaveBeenCalledWith(true))
    expect(screen.getAllByRole('menu')).toHaveLength(2)
    expect(changed).not.toHaveBeenCalled()
  })

  // Decision 99: the trigger a menu gains while open registers with the root, which shows in the
  // DOM links between the trigger and the root popup instead of the store's floating node ids.
  it.each([false, true])(
    'preserves real trigger registration, initially present=%s',
    async (initialTrigger) => {
      const changed = vi.fn()
      const Demo = defineComponent({
        setup() {
          const hasTrigger = shallowRef(initialTrigger)
          return () =>
            h(Menu.Root, { defaultOpen: true, modal: false, onOpenChange: changed }, () => [
              hasTrigger.value && h(Menu.Trigger, null, text('Options')),
              h(Popup, null, () =>
                h(Menu.SubmenuRoot, null, () => [
                  h(
                    Menu.SubmenuTrigger,
                    {
                      openOnHover: false,
                      onKeydown: (event: KeyboardEvent) => {
                        if (event.key === 'F2') {
                          hasTrigger.value = true
                        }
                      },
                    },
                    text('More'),
                  ),
                  h(Menu.Portal, null, () =>
                    h(Menu.Positioner, null, () =>
                      h(Menu.Popup, null, () => h(Menu.Item, null, text('Nested'))),
                    ),
                  ),
                ]),
              ),
            ])
        },
      })
      const { user } = await render(() => h(Demo))
      await focusItem('More')
      await user.keyboard('{F2}')
      const trigger = screen.getByRole('button', { name: 'Options' })
      const rootPopup = screen.getByRole('menu')
      expect(trigger).toHaveAttribute('aria-expanded', 'true')
      expect(trigger).toHaveAttribute('aria-controls', rootPopup.id)
      expect(rootPopup).toHaveAttribute('aria-labelledby', trigger.id)
      await user.keyboard('{ArrowRight}')
      await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Nested' })).toHaveFocus())
      expect(changed).not.toHaveBeenCalled()
      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByRole('menuitem', { name: 'Nested' })).toBeNull())
      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
      await waitFor(() => expect(trigger).toHaveFocus())
    },
  )
})
