import { afterEach, describe, expect, it } from 'vitest'
import { defineBehavior, withBehavior } from '../../../../packages/ui-core/src/primitive/index'
import { switchPrimitive } from '../../../../packages/ui-core/src/switch'
import { popoverPrimitive } from '../../../../packages/ui-dom/src/popover'

/** The Popover's `open` each time `tracked`'s press ran, in order. */
export const trackedCalls: boolean[] = []

/**
 * Adds `data-tracked` and a press to Popover's trigger, and a `count` slot that renders how many
 * times a press of the trigger opened the popover.
 */
export const tracked = defineBehavior({
  name: 'tracked',
  state: () => ({ opens: 0 }),
  api: (context) => ({ countOpen: () => context.set('opens', context.state.opens + 1) }),
  slots: (slot) => ({
    trigger: slot({
      attrs: { 'data-tracked': '' },
      press: (part) => {
        const open = part.state.open === true
        trackedCalls.push(open)
        if (open) part.api.countOpen()
      },
    }),
    count: slot({
      attrs: { 'data-count': (state) => String(state.opens) },
      state: (state) => ({ opens: state.opens }),
    }),
  }),
})

export const trackedPopover = withBehavior(popoverPrimitive, tracked)
export type TrackedPopover = typeof trackedPopover

export const trackedSwitch = withBehavior(
  switchPrimitive,
  defineBehavior({ name: 'tracked', slots: { root: { attrs: { 'data-tracked': '' } } } }),
)

export interface ExtendMounted {
  container: HTMLElement
  /** Runs `fn` (a DOM event) as the framework wants an outside update run, and renders. */
  act(fn: () => void): Promise<void>
  unmount(): void | Promise<void>
}

export interface ExtendHarness {
  /**
   * Renders `trackedPopover` as the framework's README spells it: its Root holding a Trigger
   * (given the user's `onClick`), the hand-written part of the `count` slot (a `span`), and
   * Portal > Positioner > Popup.
   */
  popover(onClick?: (event: unknown) => void): Promise<ExtendMounted>
  /** The server's HTML of the same tree. */
  popoverServerHtml(): Promise<string>
  /** Renders the built-in Switch: its Root holding a Thumb. */
  switch(): Promise<ExtendMounted>
}

/** The extension scenarios (BN-454), the same in every framework. */
export function defineExtendSuite(name: string, harness: ExtendHarness) {
  const mounted: ExtendMounted[] = []
  const mount = async (view: Promise<ExtendMounted>) => {
    mounted.push(await view)
    return mounted[mounted.length - 1]
  }
  const trigger = (container: ParentNode) =>
    container.querySelector('[data-slot="popover-trigger"]') as HTMLElement
  const count = (container: ParentNode) =>
    container.querySelector('[data-slot="popover-count"]') as HTMLElement
  const popup = () => document.querySelector('[data-slot="popover-popup"]')
  const press = async (view: ExtendMounted) => {
    await view.act(() => trigger(view.container).click())
  }

  describe(`${name} extension (withBehavior)`, () => {
    afterEach(async () => {
      for (const view of mounted.splice(0)) await view.unmount()
      trackedCalls.length = 0
      document.body.innerHTML = ''
    })

    describe("a behavior's attribute and handler on Popover's trigger", () => {
      it("writes the behavior's attribute in the server's HTML", async () => {
        const container = document.createElement('div')
        container.innerHTML = await harness.popoverServerHtml()
        expect(trigger(container).getAttribute('aria-expanded')).toBe('false')
        expect(trigger(container).hasAttribute('data-tracked')).toBe(true)
      })

      it("runs the behavior's handler after Popover's own, which opens and closes as before", async () => {
        const view = await mount(harness.popover())
        expect(trigger(view.container).hasAttribute('data-tracked')).toBe(true)
        expect(trigger(view.container).getAttribute('aria-expanded')).toBe('false')
        await press(view)
        expect(trigger(view.container).getAttribute('aria-expanded')).toBe('true')
        expect(popup()).not.toBe(null)
        expect(trackedCalls).toEqual([true])
        await press(view)
        expect(trigger(view.container).getAttribute('aria-expanded')).toBe('false')
        expect(trackedCalls).toEqual([true, false])
      })

      it("skips Popover's handler and the behavior's with preventBaseUIHandler()", async () => {
        let skip = false
        const view = await mount(
          harness.popover((event) => {
            if (skip) (event as Event & { preventBaseUIHandler(): void }).preventBaseUIHandler()
          }),
        )
        await press(view)
        expect(trackedCalls).toEqual([true])
        skip = true
        await press(view)
        expect(trigger(view.container).getAttribute('aria-expanded')).toBe('true')
        expect(popup()).not.toBe(null)
        expect(trackedCalls).toEqual([true])
      })
    })

    it('throws in development when a behavior writes aria-expanded on the trigger', () => {
      const expanded = defineBehavior({
        name: 'expanded',
        slots: { trigger: { attrs: { 'aria-expanded': 'true' } } },
      })
      expect(() => withBehavior(popoverPrimitive, expanded)).toThrow(
        'Base UI: primitive popover: the behavior "expanded" writes "aria-expanded" on the trigger slot',
      )
    })

    it("renders the open count of a hand-written part on the behavior's slot", async () => {
      const view = await mount(harness.popover())
      expect(count(view.container).getAttribute('data-count')).toBe('0')
      await press(view)
      expect(count(view.container).getAttribute('data-count')).toBe('1')
      await press(view)
      expect(count(view.container).getAttribute('data-count')).toBe('1')
      await press(view)
      expect(count(view.container).getAttribute('data-count')).toBe('2')
    })

    it("keeps Switch's own parts when Switch is extended the same way", async () => {
      expect(trackedSwitch.slots.root.names).toContain('data-tracked')
      expect(switchPrimitive.slots.root.names).not.toContain('data-tracked')
      const view = await mount(harness.switch())
      const root = view.container.querySelector('[data-slot="switch"]') as HTMLElement
      expect(root.hasAttribute('data-tracked')).toBe(false)
      expect(root.getAttribute('aria-checked')).toBe('false')
      await view.act(() => root.click())
      expect(root.getAttribute('aria-checked')).toBe('true')
    })
  })
}
