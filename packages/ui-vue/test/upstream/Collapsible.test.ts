import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, watch } from 'vue'
import { Collapsible, CollapsiblePanelCssVariables } from '../../src/collapsible'
import { describeConformance } from './describeConformance'
import { harness, isJSDOM, render, screen, waitFor } from './helpers'

const PANEL_CONTENT = 'This is panel content'

function frame() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve())
  })
}

function fireBeforeMatch(element: Element) {
  element.dispatchEvent(new window.Event('beforematch', { bubbles: true, cancelable: false }))
}

describe('<Collapsible />', () => {
  describe('<Collapsible.Root />', () => {
    describeConformance(
      (props) => h(Collapsible.Root, props),
      () => ({ refInstanceof: window.HTMLDivElement }),
    )

    it('opens and closes through the trigger and reports each change', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(() =>
        h(Collapsible.Root, { onOpenChange }, () => [
          h(Collapsible.Trigger, null, () => 'Trigger'),
          h(Collapsible.Panel, { 'data-testid': 'panel' }, () => PANEL_CONTENT),
        ]),
      )
      const trigger = screen.getByRole('button', { name: 'Trigger' })
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
      expect(trigger).not.toHaveAttribute('aria-controls')
      expect(screen.queryByTestId('panel')).toBe(null)

      await user.click(trigger)
      expect(trigger).toHaveAttribute('aria-expanded', 'true')
      expect(trigger).toHaveAttribute('data-panel-open')
      expect(trigger.getAttribute('aria-controls')).toBe(screen.getByTestId('panel').id)
      expect(screen.getByTestId('panel')).toHaveAttribute('data-open')
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0][0]).toBe(true)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')

      await user.click(trigger)
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
      await waitFor(() => expect(screen.queryByTestId('panel')).toBe(null))
      expect(onOpenChange.mock.calls[1][0]).toBe(false)
    })

    it('stays closed when the change is canceled', async () => {
      const { user } = await render(() =>
        h(
          Collapsible.Root,
          { onOpenChange: (_open: boolean, details: { cancel(): void }) => details.cancel() },
          () => [
            h(Collapsible.Trigger, null, () => 'Trigger'),
            h(Collapsible.Panel, { 'data-testid': 'panel' }, () => PANEL_CONTENT),
          ],
        ),
      )
      await user.click(screen.getByRole('button', { name: 'Trigger' }))
      expect(screen.queryByTestId('panel')).toBe(null)
    })

    it('is controlled by the open prop', async () => {
      const { setProps, user } = await render(
        (props: { open: boolean }) =>
          h(Collapsible.Root, { open: props.open }, () => [
            h(Collapsible.Trigger, null, () => 'Trigger'),
            h(
              Collapsible.Panel,
              { 'data-testid': 'panel', keepMounted: true },
              () => PANEL_CONTENT,
            ),
          ]),
        { open: false },
      )
      await user.click(screen.getByRole('button', { name: 'Trigger' }))
      expect(screen.getByTestId('panel')).toHaveAttribute('data-closed')

      await setProps({ open: true })
      expect(screen.getByTestId('panel')).toHaveAttribute('data-open')
    })

    it('ignores the trigger when disabled', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(() =>
        h(Collapsible.Root, { disabled: true, onOpenChange }, () => [
          h(Collapsible.Trigger, null, () => 'Trigger'),
        ]),
      )
      const trigger = screen.getByRole('button', { name: 'Trigger' })
      expect(trigger).toHaveAttribute('data-disabled')
      await user.click(trigger)
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('throws outside a root', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      await expect(render(() => h(Collapsible.Trigger))).rejects.toThrow(
        'Base UI: CollapsibleRootContext is missing. Collapsible parts must be placed within <Collapsible.Root>.',
      )
      error.mockRestore()
    })
  })

  describe('<Collapsible.Trigger />', () => {
    describeConformance(
      (props) => h(Collapsible.Root, () => h(Collapsible.Trigger, props)),
      () => ({
        refInstanceof: window.HTMLButtonElement,
        button: true,
        testRenderPropWith: 'button',
      }),
    )
  })

  describe('<Collapsible.Panel />', () => {
    describeConformance(
      (props) => h(Collapsible.Root, { defaultOpen: true }, () => h(Collapsible.Panel, props)),
      () => ({ refInstanceof: window.HTMLDivElement }),
    )

    it('registers its id with the trigger', async () => {
      await render(() =>
        h(Collapsible.Root, { defaultOpen: true }, () => [
          h(Collapsible.Trigger, null, () => 'Trigger'),
          h(Collapsible.Panel, { id: 'custom', 'data-testid': 'panel' }, () => PANEL_CONTENT),
        ]),
      )
      expect(screen.getByRole('button')).toHaveAttribute('aria-controls', 'custom')
      expect(screen.getByTestId('panel')).toHaveAttribute('id', 'custom')
    })

    it('exposes the size as CSS variables', async () => {
      await render(() =>
        h(Collapsible.Root, { defaultOpen: true }, () =>
          h(Collapsible.Panel, { 'data-testid': 'panel' }, () => PANEL_CONTENT),
        ),
      )
      const panel = screen.getByTestId('panel')
      expect(
        panel.style.getPropertyValue(CollapsiblePanelCssVariables.collapsiblePanelHeight),
      ).toBe('auto')
    })

    it('keeps the element in the DOM while closed with keepMounted', async () => {
      await render(() =>
        h(Collapsible.Root, () =>
          h(Collapsible.Panel, { keepMounted: true, 'data-testid': 'panel' }, () => PANEL_CONTENT),
        ),
      )
      const panel = screen.getByTestId('panel')
      expect(panel).toHaveAttribute('hidden')
      expect(panel).toHaveAttribute('data-closed')
    })

    it('applies the consumer style next to the size variables', async () => {
      await render(() =>
        h(Collapsible.Root, { defaultOpen: true }, () =>
          h(
            Collapsible.Panel,
            { 'data-testid': 'panel', style: { color: 'rgb(1, 2, 3)' } },
            () => PANEL_CONTENT,
          ),
        ),
      )
      const panel = screen.getByTestId('panel')
      expect(panel.style.color).toBe('rgb(1, 2, 3)')
      expect(panel.style.getPropertyValue('--collapsible-panel-width')).not.toBe('')
    })

    it('warns when hiddenUntilFound overrides keepMounted={false}', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      await render(() =>
        h(Collapsible.Root, () =>
          h(Collapsible.Panel, { hiddenUntilFound: true, keepMounted: false }, () => PANEL_CONTENT),
        ),
      )
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('keepMounted={false}` prop on `Collapsible.Panel` is ignored'),
      )
      warn.mockRestore()
    })

    describe.skipIf(isJSDOM)('translated tests', () => {
      it('keeps the measured size when an open animation finishes during a close commit', async () => {
        const animationsDisabled = (globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean })
          .BASE_UI_ANIMATIONS_DISABLED
        ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED =
          false
        let animationStarted = false
        const animation = new Animation(new KeyframeEffect(null, [], 10_000), document.timeline)
        animation.play()

        // Finishes the open animation in the commit that closes the panel.
        const ResolveAnimationOnClose = defineComponent({
          props: { open: Boolean },
          setup(props) {
            watch(
              () => props.open,
              (open) => {
                if (!open && animationStarted) {
                  animation.finish()
                }
              },
              { flush: 'post' },
            )
            return () => null
          },
        })

        const setPanelRef = (instance: unknown) => {
          const node = (instance as { $el?: HTMLElement } | null)?.$el
          if (node?.nodeType === 1) {
            node.getAnimations = () => {
              if (node.hasAttribute('data-open')) {
                animationStarted = true
                return [animation]
              }
              return []
            }
          }
        }

        try {
          await render(() =>
            h(Collapsible.Root, { defaultOpen: true }, () => [
              h(Collapsible.Trigger, null, () => 'Trigger'),
              h(
                Collapsible.Panel,
                {
                  ref: setPanelRef,
                  keepMounted: true,
                  render: (props: Record<string, unknown>, state: { open: boolean }) =>
                    h('div', props, [
                      h(ResolveAnimationOnClose, { open: state.open }),
                      PANEL_CONTENT,
                    ]),
                  style: { transition: 'height 10s linear' },
                },
                () => PANEL_CONTENT,
              ),
            ]),
          )
          const panel = screen.getByText(PANEL_CONTENT)
          await frame()
          expect(animationStarted).toBe(true)

          screen.getByRole('button', { name: 'Trigger' }).click()
          await waitFor(() => expect(panel).toHaveAttribute('data-closed'))

          expect(panel.style.getPropertyValue('--collapsible-panel-height')).toMatch(/px$/)
        } finally {
          animation.cancel()
          ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED =
            animationsDisabled
        }
      })
    })

    describe.skipIf(isJSDOM || !('onbeforematch' in window))('prop: hiddenUntilFound', () => {
      it('uses `hidden="until-found"` to hide the panel, and expands it on beforematch', async () => {
        const onOpenChange = vi.fn()
        await render(() =>
          h(Collapsible.Root, { defaultOpen: false, onOpenChange }, () => [
            h(Collapsible.Trigger),
            h(
              Collapsible.Panel,
              { hiddenUntilFound: true, keepMounted: true },
              () => PANEL_CONTENT,
            ),
          ]),
        )
        const panel = screen.getByText(PANEL_CONTENT)
        expect(panel).toHaveAttribute('hidden', 'until-found')

        fireBeforeMatch(panel)
        await waitFor(() => expect(panel).toHaveAttribute('data-open'))

        expect(onOpenChange).toHaveBeenCalledTimes(1)
      })

      it('restores the transition duration before the first close after a beforematch open', async () => {
        const App = () =>
          h('div', [
            h(
              'style',
              `.transition-test-panel { overflow: hidden; height: var(--collapsible-panel-height); transition-property: height; transition-duration: 999ms; transition-timing-function: linear; }
               .transition-test-panel[data-starting-style], .transition-test-panel[data-ending-style] { height: 0; }`,
            ),
            h(Collapsible.Root, () => [
              h(Collapsible.Trigger, null, () => 'Trigger'),
              h(
                Collapsible.Panel,
                {
                  class: 'transition-test-panel',
                  'data-testid': 'panel',
                  hiddenUntilFound: true,
                  keepMounted: true,
                  style: { transitionDuration: '123ms' },
                },
                () => PANEL_CONTENT,
              ),
            ]),
          ])
        const { user } = await render(() => h(App))
        const panel = screen.getByTestId('panel')
        const trigger = screen.getByRole('button', { name: 'Trigger' })

        fireBeforeMatch(panel)
        await waitFor(() => expect(panel).toHaveAttribute('data-open'))
        await frame()
        await frame()
        expect(getComputedStyle(panel).transitionDuration).toBe('0s')

        // The close lasts one frame without exit animations (`user.click` would wait it out).
        harness.skipFrameWait = true
        await user.click(trigger)

        // All three hold only while the closing transition runs, so check them in one snapshot.
        await waitFor(() => {
          expect({
            endingStyle: panel.hasAttribute('data-ending-style'),
            transitionDuration: panel.style.transitionDuration,
            animations: panel.getAnimations().length,
          }).toEqual({ endingStyle: true, transitionDuration: '123ms', animations: 1 })
        })
      })
    })
  })
})
