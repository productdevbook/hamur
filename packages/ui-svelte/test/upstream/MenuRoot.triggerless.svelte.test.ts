import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { DirectionProvider } from '../../src/direction-provider'
import { Menu } from '../../src/menu'
import { onMount, tick, untrack } from 'svelte'
import { useMenuRootContext } from '../../src/menu/context.svelte'
import { act, defineComponent, Fragment, h, isJSDOM, render, screen, waitFor } from './helpers'

const text = (value: string) => () => value

/** Resets the browser pointer state that persists between browser tests. */
async function resetBrowserPointer() {
  if (!isJSDOM) {
    const { userEvent } = await import('vitest/browser')
    await userEvent.unhover(document.body)
  }
}

// `defineComponent` setup receives the props once, with the child nodes as `children`.
const Popup = defineComponent((props) => {
  const { children, ...portalProps } = props
  return () =>
    h(Menu.Portal, portalProps, () =>
      h(Menu.Positioner, { anchor: document.body }, () => h(Menu.Popup, null, () => children)),
    )
})

const Submenu = defineComponent((props) => {
  const { label, children, openOnHover = false, ...rootProps } = props
  return () =>
    h(Menu.SubmenuRoot, rootProps, () => [
      h(Menu.SubmenuTrigger, { openOnHover, delay: 0 }, text(label)),
      h(Menu.Portal, null, () =>
        h(Menu.Positioner, null, () => h(Menu.Popup, null, () => children)),
      ),
    ])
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
      const Demo = defineComponent(() => {
        let anchor = $state.raw<HTMLButtonElement | null>(null)
        return () =>
          h(Fragment, null, [
            h(
              'button',
              {
                type: 'button',
                onclick: (event: MouseEvent) => {
                  anchor = event.currentTarget as HTMLButtonElement
                },
              },
              'Open',
            ),
            h(
              Menu.Root,
              {
                open: Boolean(anchor),
                onOpenChange: (open: boolean, details: any) => {
                  changed(open, details.reason)
                  if (!open) {
                    anchor = null
                  }
                },
              },
              () =>
                h(Menu.Portal, { keepMounted }, () =>
                  h(Menu.Positioner, { anchor: anchor }, () =>
                    h(Menu.Popup, null, () =>
                      h(Submenu, { label: 'More' }, () => h(Menu.Item, null, text('Nested'))),
                    ),
                  ),
                ),
            ),
          ])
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

  it.each([false, true])(
    'preserves real trigger registration, initially present=%s',
    async (initialTrigger) => {
      const changed = vi.fn()
      const registered = vi.fn()
      const rootIds = vi.fn()
      const CaptureTriggerIds = defineComponent(() => {
        const { store } = useMenuRootContext()
        // React's layout effect runs a child's effect before its parent's; so does `onMount`.
        onMount(() => {
          registered(store, store.select('floatingNodeId'), store.select('floatingParentNodeId'))
        })
        return () => null
      })
      const Demo = defineComponent(() => {
        let hasTrigger = $state.raw(initialTrigger)
        const capture = () => {
          if (hasTrigger) {
            const [store, nodeId, parentNodeId] = registered.mock.lastCall!
            rootIds(
              store.select('floatingNodeId'),
              nodeId,
              store.select('floatingParentNodeId'),
              parentNodeId,
            )
          }
        }
        // React runs a child's layout effects before its parent's. A Svelte effect that is
        // already scheduled runs before the `onMount` of a child created by the same flush, so
        // capture once the flush ends. Runs on mount and whenever `hasTrigger` changes.
        $effect(() => {
          void hasTrigger
          void tick().then(() => untrack(capture))
        })
        return () =>
          h(Menu.Root, { defaultOpen: true, modal: false, onOpenChange: changed }, () => [
            hasTrigger &&
              h(Fragment, null, [h(Menu.Trigger, null, text('Options')), h(CaptureTriggerIds)]),
            h(Popup, null, () =>
              h(Menu.SubmenuRoot, null, () => [
                h(
                  Menu.SubmenuTrigger,
                  {
                    openOnHover: false,
                    onkeydown: (event: KeyboardEvent) => {
                      if (event.key === 'F2') {
                        hasTrigger = true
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
      })
      const { user } = await render(() => h(Demo))
      await focusItem('More')
      await user.keyboard('{F2}')
      const trigger = screen.getByRole('button', { name: 'Options' })
      expect(rootIds).toHaveBeenCalled()
      for (const [nodeId, triggerNodeId, parentNodeId, triggerParentNodeId] of rootIds.mock.calls) {
        expect(triggerNodeId).toBeDefined()
        expect(nodeId).toBe(triggerNodeId)
        expect(parentNodeId).toBe(triggerParentNodeId)
      }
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
