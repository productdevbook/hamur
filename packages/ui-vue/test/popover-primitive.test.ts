import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick } from 'vue'
import type { VNode } from 'vue'
import { Popover } from '../src/popover'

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

function testPopover(title?: { id?: string }) {
  return h(Popover.Root, null, () => [
    h(Popover.Trigger, { 'data-testid': 'trigger' }, () => 'Open'),
    h(Popover.Portal, null, () =>
      h(Popover.Positioner, null, () =>
        h(Popover.Popup, { 'data-testid': 'popup' }, () => [
          title ? h(Popover.Title, title, () => 'Title') : null,
          h(Popover.Description, { id: 'description' }, () => 'Description'),
        ]),
      ),
    ),
  ])
}

const byTestId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement
async function press(element: HTMLElement) {
  element.click()
  await nextTick()
  await nextTick()
}

describe('Vue Popover id references', () => {
  it('names the popup from the trigger only while the popup is open', async () => {
    await mount(() => testPopover())
    const trigger = byTestId('trigger')
    expect(trigger.hasAttribute('aria-controls')).toBe(false)
    await press(trigger)
    const popup = byTestId('popup')
    expect(popup.id).not.toBe('')
    expect(trigger.getAttribute('aria-controls')).toBe(popup.id)
    await press(trigger)
    expect(trigger.hasAttribute('aria-controls')).toBe(false)
  })

  it('labels the popup by the title and describes it by the description', async () => {
    await mount(() => testPopover({}))
    await press(byTestId('trigger'))
    const popup = byTestId('popup')
    const title = popup.querySelector('h2')!
    expect(title.id).not.toBe('')
    expect(popup.getAttribute('aria-labelledby')).toBe(title.id)
    expect(popup.getAttribute('aria-describedby')).toBe('description')
  })

  it("names the author's id on the title", async () => {
    await mount(() => testPopover({ id: 'author-title' }))
    await press(byTestId('trigger'))
    expect(byTestId('popup').getAttribute('aria-labelledby')).toBe('author-title')
  })

  it('leaves aria-labelledby out without a title', async () => {
    await mount(() => testPopover())
    await press(byTestId('trigger'))
    expect(byTestId('popup').hasAttribute('aria-labelledby')).toBe(false)
  })
})

describe('Vue Popover asleep', () => {
  it('adds no document listener for 100 closed popovers, and the first press opens one', async () => {
    let added: ReturnType<typeof vi.spyOn> | undefined
    await mount(
      () =>
        Array.from({ length: 100 }, (_, index) =>
          h(Popover.Root, { key: index }, () => [
            h(Popover.Trigger, { 'data-testid': `trigger-${index}` }, () => 'Open'),
            h(Popover.Portal, null, () =>
              h(Popover.Positioner, null, () =>
                h(Popover.Popup, { 'data-testid': `popup-${index}` }, () => 'Content'),
              ),
            ),
          ]),
        ),
      () => {
        added = vi.spyOn(document, 'addEventListener')
      },
    )
    expect(added).toHaveBeenCalledTimes(0)
    expect(document.querySelector('[role="dialog"]')).toBe(null)

    await press(byTestId('trigger-7'))
    expect(byTestId('trigger-7').getAttribute('aria-expanded')).toBe('true')
    expect(byTestId('popup-7')).not.toBe(null)
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1)
  })
})
