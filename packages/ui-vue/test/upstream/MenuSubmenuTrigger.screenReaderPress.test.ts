import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { fireEvent as domFireEvent } from '@testing-library/dom'
import { Menu } from '../../src/menu'
import { flush, isJSDOM, render, screen } from './helpers'

function Test(props: { submenuTriggerProps?: Record<string, any> }) {
  return h(Menu.Root, null, () => [
    h(Menu.Trigger, null, () => 'Open menu'),
    h(Menu.Portal, null, () =>
      h(Menu.Positioner, null, () =>
        h(Menu.Popup, { 'data-testid': 'parent-menu' }, () =>
          h(Menu.SubmenuRoot, null, () => [
            h(
              Menu.SubmenuTrigger,
              { 'data-testid': 'submenu-trigger', ...props.submenuTriggerProps },
              () => 'More',
            ),
            h(Menu.Portal, null, () =>
              h(Menu.Positioner, null, () =>
                h(Menu.Popup, { 'data-testid': 'submenu' }, () => [
                  h(Menu.Item, null, () => 'Alpha'),
                  h(Menu.Item, null, () => 'Beta'),
                ]),
              ),
            ),
          ]),
        ),
      ),
    ),
  ])
}

async function fireScreenReaderMouseDown(element: Element) {
  domFireEvent.pointerDown(element, {
    pointerType: 'mouse',
    width: 1,
    height: 1,
    pressure: 0,
    detail: 0,
    buttons: 0,
  })
  domFireEvent.mouseDown(element, { detail: 0 })
  await flush()
}

// Slimmed (BN-356) to the title only this translation covers: the neutral run skips it
// (`packages/ui-vue/test/neutral/divergences.ts`); the rest of upstream's file runs there.
// `isVirtualPointerEvent` returns `false` under jsdom, so the virtual press cannot be detected there.
describe.skipIf(isJSDOM)('<Menu.SubmenuTrigger /> with a screen reader press', () => {
  it('opens on a screen reader press without waiting a frame', async () => {
    const { user } = await render(() => Test({}))

    await user.click(screen.getByRole('button', { name: 'Open menu' }))
    const submenuTrigger = await screen.findByTestId('submenu-trigger')

    await fireScreenReaderMouseDown(submenuTrigger)

    // The reader re-syncs focus to its cursor right after the press, so the open cannot wait.
    expect(screen.queryByTestId('submenu')).not.toBe(null)
  })
})
