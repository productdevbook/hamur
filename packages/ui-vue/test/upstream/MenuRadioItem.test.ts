import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { Menu } from '../../src/menu'
import { act, fireEvent, isJSDOM, render, screen, waitFor } from './helpers'

const keyDown = (element: Element, key: string) =>
  fireEvent(element, new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))

// Upstream wraps the suite in `clock.withFakeTimers()` (shouldAdvanceTime); Vue tests run on real timers.

// Slimmed (BN-356) to the title only this translation covers: the neutral run skips it
// (`packages/ui-vue/test/neutral/divergences.ts`); the rest of upstream's file runs there.
describe('<Menu.RadioItem />', () => {
  it('perf: does not rerender menu items unnecessarily', async ({ skip }) => {
    if (isJSDOM) {
      skip()
    }

    const renderItem1Spy = vi.fn()
    const renderItem2Spy = vi.fn()
    const renderItem3Spy = vi.fn()
    const renderItem4Spy = vi.fn()

    const LoggingRoot = defineComponent({
      name: 'LoggingRoot',
      inheritAttrs: false,
      props: { renderSpy: { type: Function, required: true } },
      setup(props, { attrs, slots }) {
        return () => {
          ;(props.renderSpy as () => void)()
          return h('li', attrs, slots.default?.())
        }
      },
    })

    await render(() =>
      h(Menu.Root, { open: true }, () =>
        h(Menu.Portal, null, () =>
          h(Menu.Positioner, null, () =>
            h(Menu.Popup, null, () =>
              h(Menu.RadioGroup, null, () => [
                h(
                  Menu.RadioItem,
                  {
                    value: 1,
                    render: h(LoggingRoot, { renderSpy: renderItem1Spy }),
                    id: 'item-1',
                  },
                  () => '1',
                ),
                h(
                  Menu.RadioItem,
                  {
                    value: 2,
                    render: h(LoggingRoot, { renderSpy: renderItem2Spy }),
                    id: 'item-2',
                  },
                  () => '2',
                ),
                h(
                  Menu.RadioItem,
                  {
                    value: 3,
                    render: h(LoggingRoot, { renderSpy: renderItem3Spy }),
                    id: 'item-3',
                  },
                  () => '3',
                ),
                h(
                  Menu.RadioItem,
                  {
                    value: 4,
                    render: h(LoggingRoot, { renderSpy: renderItem4Spy }),
                    id: 'item-4',
                  },
                  () => '4',
                ),
              ]),
            ),
          ),
        ),
      ),
    )

    const menuItems = screen.getAllByRole('menuitemradio')
    await act(async () => {
      menuItems[0].focus()
    })

    renderItem1Spy.mockClear()
    renderItem2Spy.mockClear()
    renderItem3Spy.mockClear()
    renderItem4Spy.mockClear()

    expect(renderItem1Spy.mock.calls.length).toBe(0)

    await keyDown(menuItems[0], 'ArrowDown') // highlights '2'

    // React renders twice in strict mode, so upstream expects 2 calls per render; Vue renders once.

    await waitFor(
      () => {
        expect(renderItem1Spy.mock.calls.length).toBe(1) // '1' rerenders as it loses highlight
      },
      { timeout: 1000 },
    )

    await waitFor(
      () => {
        expect(renderItem2Spy.mock.calls.length).toBe(1) // '2' rerenders as it receives highlight
      },
      { timeout: 1000 },
    )

    // neither the highlighted nor the selected state of these options changed,
    // so they don't need to rerender:
    expect(renderItem3Spy.mock.calls.length).toBe(0)
    expect(renderItem4Spy.mock.calls.length).toBe(0)
  })
})
