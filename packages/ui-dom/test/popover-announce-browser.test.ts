import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'

describe.skipIf(typeof document === 'undefined')('Popover with announce in a browser', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let kernel: typeof import('@hamur/ui-core/primitive/index')
  let popover: typeof import('../src/popover')
  let runtime: typeof import('../src/popups/popoverRuntime')
  let retained: typeof import('../src/popups/popupRuntime').retainedRuntime
  let inlineRect: typeof import('../src/popups/inlineRect')
  let mount: typeof import('./primitive/mount').mount
  let browser: typeof import('vitest/browser')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    kernel = await import('@hamur/ui-core/primitive/index')
    popover = await import('../src/popover')
    runtime = await import('../src/popups/popoverRuntime')
    retained = (await import('../src/popups/popupRuntime')).retainedRuntime
    inlineRect = await import('../src/popups/inlineRect')
    mount = (await import('./primitive/mount')).mount
    browser = await import('vitest/browser')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).reverse()) unmount()
    document.body.innerHTML = ''
  })

  const addButton = (name: string) => {
    const button = document.createElement('button')
    button.textContent = name
    document.body.append(button)
    return button
  }
  const setup = ({
    primitive = popover.popoverPrimitive,
    options = { announce: true } as Record<string, unknown>,
    portal = false,
    positioner: props = {} as Record<string, unknown>,
  } = {}) => {
    const instance = kernel.createInstance(primitive, { host: k.testHost.host(), options })
    const render = (
      ...args: Parameters<typeof mount> extends [unknown, ...infer R] ? R : never
    ) => {
      const part = mount(instance, ...args)
      unmounts.push(part.unmount)
      return part.element
    }
    const before = addButton('before')
    const trigger = render('trigger', {
      tag: 'button',
      props: { id: 'trigger', key: 'trigger', 'aria-label': 'More' },
    })
    trigger.textContent = 'i'
    const root = portal ? render('portal', { tag: 'div' }) : document.body
    const positioner = render('positioner', { tag: 'div', props, container: () => root })
    const popup = render('popup', {
      tag: 'div',
      props: { id: 'popup' },
      container: () => positioner,
    })
    popup.textContent = 'Charged monthly.'
    const after = addButton('after')
    return { instance, before, trigger, positioner, popup, after }
  }

  it.each([
    { name: 'Tab in place', portal: false, keys: '{Tab}', to: 'after' },
    { name: 'Tab with a portal', portal: true, keys: '{Tab}', to: 'after' },
    { name: 'Shift+Tab in place', portal: false, keys: '{Shift>}{Tab}{/Shift}', to: 'before' },
    { name: 'Shift+Tab with a portal', portal: true, keys: '{Shift>}{Tab}{/Shift}', to: 'before' },
  ] as const)('$name leaves the trigger and closes the note', async ({ portal, keys, to }) => {
    const rendered = setup({ portal })
    const region = document.querySelector('[role="status"]')!
    rendered.trigger.focus()
    await browser.userEvent.keyboard('{Enter}')
    await expect.poll(() => region.textContent).toBe('Charged monthly.')
    expect(rendered.instance.state.open).toBe(true)
    expect(document.activeElement).toBe(rendered.trigger)
    await browser.userEvent.keyboard(keys)
    expect(document.activeElement).toBe(rendered[to])
    expect(rendered.instance.state.open).toBe(false)
    expect(region.textContent).toBe('')
  })

  it.each([
    { name: 'the last line with the inline middleware', inline: true, center: 250 },
    { name: 'the whole anchor without it', inline: false, center: 350 },
  ])('puts a popup below $name', async ({ inline, center }) => {
    const rect = (left: number, top: number, width: number, height: number) =>
      new DOMRect(left, top, width, height)
    const anchor = {
      getBoundingClientRect: () => rect(200, 100, 300, 40),
      getClientRects: () => [rect(400, 100, 100, 20), rect(200, 120, 100, 20)],
    }
    const primitive = {
      ...popover.popoverPrimitive,
      definition: {
        ...popover.popoverPrimitive.definition,
        api: retained((given) =>
          runtime.createPopoverRuntime(given, {
            inline: inline ? inlineRect.createInlineMiddleware({ current: undefined }) : undefined,
          }),
        ),
      },
    } as typeof popover.popoverPrimitive
    const { trigger, positioner } = setup({ primitive, options: {}, positioner: { anchor } })
    trigger.click()
    await expect
      .poll(() => {
        const box = positioner.getBoundingClientRect()
        return Math.round((box.left + box.right) / 2)
      })
      .toBe(center)
    expect(Math.round(positioner.getBoundingClientRect().top)).toBe(140)
  })
})
