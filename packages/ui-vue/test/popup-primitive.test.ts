import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick } from 'vue'
import type { VNode } from 'vue'
import { AlertDialog } from '../src/alert-dialog'
import { Dialog } from '../src/dialog'
import { Drawer } from '../src/drawer'
import { PreviewCard } from '../src/preview-card'
import { Tooltip } from '../src/tooltip'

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
  for (let index = 0; index < 4; index += 1) await nextTick()
}

const wake: Record<string, (element: HTMLElement) => Promise<void>> = {
  press: async (element) => {
    element.click()
    await settle()
  },
  hover: async (element) => {
    element.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
    element.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
    element.dispatchEvent(new MouseEvent('mouseenter'))
    element.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 30))
    await settle()
  },
}

describe.each([
  {
    name: 'Tooltip',
    how: 'hover',
    attr: 'data-base-ui-tooltip-trigger',
    tree: (index: number) =>
      h(Tooltip.Root, { key: index }, () => [
        h(Tooltip.Trigger, { 'data-testid': `trigger-${index}`, delay: 0 }, () => 'Open'),
        h(Tooltip.Portal, null, () =>
          h(Tooltip.Positioner, null, () =>
            h(Tooltip.Popup, { 'data-testid': `popup-${index}` }, () => 'Content'),
          ),
        ),
      ]),
  },
  {
    name: 'PreviewCard',
    how: 'hover',
    attr: 'href',
    tree: (index: number) =>
      h(PreviewCard.Root, { key: index }, () => [
        h(
          PreviewCard.Trigger,
          { 'data-testid': `trigger-${index}`, href: '#', delay: 0 },
          () => 'Open',
        ),
        h(PreviewCard.Portal, null, () =>
          h(PreviewCard.Positioner, null, () =>
            h(PreviewCard.Popup, { 'data-testid': `popup-${index}` }, () => 'Content'),
          ),
        ),
      ]),
  },
  {
    name: 'Dialog',
    how: 'press',
    attr: 'aria-haspopup',
    tree: (index: number) =>
      h(Dialog.Root, { key: index }, () => [
        h(Dialog.Trigger, { 'data-testid': `trigger-${index}` }, () => 'Open'),
        h(Dialog.Portal, null, () =>
          h(Dialog.Popup, { 'data-testid': `popup-${index}` }, () => 'Content'),
        ),
      ]),
  },
  {
    name: 'Drawer',
    how: 'press',
    attr: 'aria-haspopup',
    tree: (index: number) =>
      h(Drawer.Root as any, { key: index }, () => [
        h(Drawer.Trigger, { 'data-testid': `trigger-${index}` }, () => 'Open'),
        h(Drawer.Portal, null, () =>
          h(Drawer.Viewport, null, () =>
            h(Drawer.Popup, { 'data-testid': `popup-${index}` }, () => 'Content'),
          ),
        ),
      ]),
  },
  {
    name: 'AlertDialog',
    how: 'press',
    attr: 'aria-haspopup',
    tree: (index: number) =>
      h(AlertDialog.Root, { key: index }, () => [
        h(AlertDialog.Trigger, { 'data-testid': `trigger-${index}` }, () => 'Open'),
        h(AlertDialog.Portal, null, () =>
          h(AlertDialog.Popup, { 'data-testid': `popup-${index}` }, () => 'Content'),
        ),
      ]),
  },
])('Vue $name asleep', ({ name, how, attr, tree }) => {
  it(`adds no document listener for 100 closed ${name}s, and the first ${how} opens one`, async () => {
    let added: ReturnType<typeof vi.spyOn> | undefined
    await mount(
      () => Array.from({ length: 100 }, (_, index) => tree(index)),
      () => {
        added = vi.spyOn(document, 'addEventListener')
      },
    )
    expect(added).toHaveBeenCalledTimes(0)
    expect(document.querySelectorAll('[data-testid^="popup-"]')).toHaveLength(0)
    expect(byTestId('trigger-7').hasAttribute(attr)).toBe(true)

    await wake[how](byTestId('trigger-7'))
    expect(byTestId('popup-7')).not.toBe(null)
    expect(document.querySelectorAll('[data-testid^="popup-"]')).toHaveLength(1)
  })
})
