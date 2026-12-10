import { flush } from 'solid-js'
import userEvent from '@testing-library/user-event'
import { render } from '@solidjs/testing-library'
import { Accordion } from '../src/accordion'

describe('Accordion', () => {
  // The server rendering and hydration tests of `Accordion.Root` wait for the neutral layer's
  // `renderToString`; this checks the client side of what they assert (the generated ids link the
  // parts).
  it('links the trigger, the panel and the header by their generated ids', () => {
    const { container } = render(() => (
      <Accordion.Root defaultValue={['a']}>
        <Accordion.Item value="a">
          <Accordion.Header>
            <Accordion.Trigger>Trigger</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>Panel</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))
    flush()
    const trigger = container.querySelector('button')!
    const panel = container.querySelector('[role="region"]')!
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.getAttribute('aria-controls')).toBe(panel.id)
    expect(panel.getAttribute('aria-labelledby')).toBe(trigger.id)
  })

  it('sets the accordion size variables on an open panel', () => {
    const { container } = render(() => (
      <Accordion.Root defaultValue={[0]}>
        <Accordion.Item value={0}>
          <Accordion.Trigger>Trigger</Accordion.Trigger>
          <Accordion.Panel>Panel</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))
    flush()
    const panel = container.querySelector('[role="region"]') as HTMLElement
    expect(panel.style.getPropertyValue('--accordion-panel-height')).not.toBe('')
    expect(panel.style.getPropertyValue('--accordion-panel-width')).not.toBe('')
    // Upstream's accordion panel sets only its own variables, not the collapsible's.
    expect(panel.style.getPropertyValue('--collapsible-panel-height')).toBe('')
    expect(panel.style.getPropertyValue('--collapsible-panel-width')).toBe('')
  })

  describe.skipIf(/jsdom/.test(window.navigator.userAgent))('CSS transitions', () => {
    afterEach(() => {
      ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
    })

    it('keeps the closing panel visible until its exit transition completes when switching items', async () => {
      ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = false
      const { container } = render(() => (
        <>
          <style>{`
            [data-testid^='panel-'] {
              overflow: hidden;
              height: var(--accordion-panel-height);
              transition: height 1000ms linear;
            }
            [data-testid^='panel-'][data-starting-style],
            [data-testid^='panel-'][data-ending-style] {
              height: 0;
            }
          `}</style>
          <Accordion.Root defaultValue={[0]} multiple={false}>
            <Accordion.Item value={0}>
              <Accordion.Trigger>Trigger 1</Accordion.Trigger>
              <Accordion.Panel data-testid="panel-1" keepMounted>
                First panel
              </Accordion.Panel>
            </Accordion.Item>
            <Accordion.Item value={1}>
              <Accordion.Trigger>Trigger 2</Accordion.Trigger>
              <Accordion.Panel data-testid="panel-2" keepMounted>
                Second panel
              </Accordion.Panel>
            </Accordion.Item>
          </Accordion.Root>
        </>
      ))
      flush()
      const panel1 = container.querySelector('[data-testid="panel-1"]') as HTMLElement
      const panel2 = container.querySelector('[data-testid="panel-2"]') as HTMLElement
      const until = async (condition: () => boolean, ms = 5000) => {
        for (let waited = 0; waited < ms && !condition(); waited += 10) {
          await new Promise((resolve) => setTimeout(resolve, 10))
          flush()
        }
        expect(condition()).toBe(true)
      }
      await until(() => panel1.style.getPropertyValue('--accordion-panel-height') === 'auto')
      expect(panel1.hasAttribute('data-ending-style')).toBe(false)

      await userEvent.setup().click(container.querySelectorAll('button')[1])
      flush()

      await until(
        () =>
          panel1.hasAttribute('data-ending-style') &&
          !panel1.hasAttribute('hidden') &&
          panel1.style.getPropertyValue('--accordion-panel-height').endsWith('px') &&
          panel2.hasAttribute('data-open'),
        900,
      )
      await until(() => panel1.hasAttribute('hidden'))
      expect(panel1.hasAttribute('data-ending-style')).toBe(false)
      expect(panel2.hasAttribute('hidden')).toBe(false)
    })
  })
})
