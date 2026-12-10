import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick } from 'vue'
import type { VNode } from 'vue'
import { NavigationMenu } from '../src/navigation-menu'

const cleanups: Array<() => void> = []
afterEach(() => {
  while (cleanups.length) cleanups.pop()!()
  vi.restoreAllMocks()
})

async function mount(render: () => VNode | VNode[], before?: () => void) {
  const host = document.createElement('div')
  document.body.append(host)
  before?.()
  const app = createApp({ render })
  app.mount(host)
  cleanups.push(() => {
    app.unmount()
    host.remove()
  })
  await nextTick()
}

const byTestId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement
async function press(element: HTMLElement) {
  element.click()
  await nextTick()
  await nextTick()
}

describe('Vue NavigationMenu asleep', () => {
  it('adds no document listener for 100 closed menus, and the first press opens one', async () => {
    let added: ReturnType<typeof vi.spyOn> | undefined
    await mount(
      () =>
        Array.from({ length: 100 }, (_, index) =>
          h(NavigationMenu.Root, { key: index }, () => [
            h(NavigationMenu.List, null, () =>
              h(NavigationMenu.Item, { value: 'one' }, () => [
                h(NavigationMenu.Trigger, { 'data-testid': `trigger-${index}` }, () => 'One'),
                h(NavigationMenu.Content, null, () => 'Content'),
              ]),
            ),
            h(NavigationMenu.Portal, null, () =>
              h(NavigationMenu.Positioner, null, () =>
                h(NavigationMenu.Popup, { 'data-testid': `popup-${index}` }, () =>
                  h(NavigationMenu.Viewport),
                ),
              ),
            ),
          ]),
        ),
      () => {
        added = vi.spyOn(document, 'addEventListener')
      },
    )
    expect(added).toHaveBeenCalledTimes(0)
    expect(document.querySelector('[data-testid^="popup-"]')).toBe(null)

    await press(byTestId('trigger-7'))
    expect(added!.mock.calls.length).toBeGreaterThan(0)
    expect(byTestId('trigger-7').getAttribute('aria-expanded')).toBe('true')
    expect(byTestId('popup-7')).not.toBe(null)
    expect(document.querySelectorAll('[data-testid^="popup-"]')).toHaveLength(1)
    expect(byTestId('trigger-8').getAttribute('aria-expanded')).toBe('false')
  })
})
