import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { Accordion } from '../../src/accordion'
import { isJSDOM, render, screen, waitFor } from './helpers'

/**
 * Translated from `tests/ui-upstream/react/src/accordion/panel/AccordionPanel.test.tsx` ("CSS transitions"):
 * the neutral run keeps animations disabled, so the closing panel is visible for less than the
 * frame that `await user.click()` waits for. Here the transition runs, as it does in a browser,
 * and the assertions are upstream's.
 */
describe('<Accordion.Panel />', () => {
  describe.skipIf(isJSDOM)('CSS transitions', () => {
    let animationsDisabled: boolean | undefined
    beforeEach(() => {
      animationsDisabled = (globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean })
        .BASE_UI_ANIMATIONS_DISABLED
      ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = false
    })
    afterEach(() => {
      ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED =
        animationsDisabled
    })

    it('keeps the closing panel visible until its exit transition completes when switching items', async () => {
      const { user } = await render(() => [
        h(
          'style',
          `
            .transition-test-panel {
              overflow: hidden;
              height: var(--accordion-panel-height);
              transition: height 300ms linear;
            }

            .transition-test-panel[data-starting-style],
            .transition-test-panel[data-ending-style] {
              height: 0;
            }
          `,
        ),
        h(Accordion.Root, { defaultValue: [0], multiple: false }, () => [
          h(Accordion.Item, { value: 0 }, () => [
            h(Accordion.Header, null, () => h(Accordion.Trigger, null, () => 'Trigger 1')),
            h(
              Accordion.Panel,
              { class: 'transition-test-panel', 'data-testid': 'panel-1', keepMounted: true },
              () => 'First panel',
            ),
          ]),
          h(Accordion.Item, { value: 1 }, () => [
            h(Accordion.Header, null, () => h(Accordion.Trigger, null, () => 'Trigger 2')),
            h(
              Accordion.Panel,
              { class: 'transition-test-panel', 'data-testid': 'panel-2', keepMounted: true },
              () => 'Second panel',
            ),
          ]),
        ]),
      ])

      const trigger2 = screen.getByRole('button', { name: 'Trigger 2' })
      const panel1 = screen.getByTestId('panel-1')
      const panel2 = screen.getByTestId('panel-2')

      await waitFor(() => {
        expect(panel1.style.getPropertyValue('--accordion-panel-height')).toBe('auto')
      })
      expect(panel1).toHaveAttribute('data-open')

      await user.click(trigger2)

      // The closing panel's mid-transition state is transient, so capture it in one snapshot.
      await waitFor(() => {
        expect({
          panel1EndingStyle: panel1.hasAttribute('data-ending-style'),
          panel1Hidden: panel1.hasAttribute('hidden'),
          panel1HeightInPx: panel1.style
            .getPropertyValue('--accordion-panel-height')
            .endsWith('px'),
          panel2Open: panel2.hasAttribute('data-open'),
        }).toEqual({
          panel1EndingStyle: true,
          panel1Hidden: false,
          panel1HeightInPx: true,
          panel2Open: true,
        })
      })

      await waitFor(() => {
        expect(panel1).toHaveAttribute('hidden')
      })
      expect(panel2).not.toHaveAttribute('hidden')
    })
  })
})
