import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick } from 'vue'
import type { VNode } from 'vue'
import { Autocomplete } from '../src/autocomplete'
import { Combobox } from '../src/combobox'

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
const settle = async () => {
  for (let index = 0; index < 4; index += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
}

describe.each([
  { name: 'Combobox', parts: Combobox },
  { name: 'Autocomplete', parts: Autocomplete },
])('Vue $name asleep', ({ name, parts }) => {
  it(`adds no document listener for 100 closed ${name}s, and the first trigger press opens one`, async () => {
    let added: ReturnType<typeof vi.spyOn> | undefined
    await mount(
      () =>
        Array.from({ length: 100 }, (_, index) =>
          h(parts.Root, { key: index, items: ['a', 'b'] }, () => [
            h(parts.Input, { 'data-testid': `input-${index}` }),
            h(parts.Trigger, { 'data-testid': `trigger-${index}` }, () => 'Open'),
            h(parts.Portal, null, () =>
              h(parts.Positioner, null, () =>
                h(parts.Popup, { 'data-testid': `popup-${index}` }, () =>
                  h(parts.List, null, (item: string) =>
                    h(parts.Item, { key: item, value: item }, () => item),
                  ),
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
    expect(document.querySelectorAll('[data-testid^="popup-"]')).toHaveLength(0)
    expect(byTestId('trigger-7').getAttribute('aria-expanded')).toBe('false')

    byTestId('trigger-7').dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true, button: 0, detail: 1 }),
    )
    byTestId('trigger-7').click()
    await settle()
    expect(byTestId('popup-7')).not.toBe(null)
    expect(document.querySelectorAll('[data-testid^="popup-"]')).toHaveLength(1)
    expect(added!.mock.calls.length).toBeGreaterThan(0)
  })
})
