import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'

describe.skipIf(typeof document === 'undefined')('Popover with announce in a browser', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let kernel: typeof import('@hamur/ui-core/primitive/index')
  let popover: typeof import('../src/popover')
  let mount: typeof import('./primitive/mount').mount
  let browser: typeof import('vitest/browser')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    kernel = await import('@hamur/ui-core/primitive/index')
    popover = await import('../src/popover')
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
  const setup = ({ portal = false } = {}) => {
    const instance = kernel.createInstance(popover.popoverPrimitive, {
      host: k.testHost.host(),
      options: { announce: true },
    })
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
    const positioner = render('positioner', { tag: 'div', container: () => root })
    const popup = render('popup', {
      tag: 'div',
      props: { id: 'popup' },
      container: () => positioner,
    })
    popup.textContent = 'Charged monthly.'
    const after = addButton('after')
    return { instance, before, trigger, after }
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
})
