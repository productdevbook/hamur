import { createApp, createSSRApp, defineComponent, h, nextTick } from 'vue'
import type { Component } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { popoverTags } from '@hamur/ui-dom/popover'
import { defineExtendSuite, trackedPopover } from '@hamur/ui-behavior-tests/extend'
import { createParts, usePart } from '../src/primitive-api'
import { Switch } from '../src/switch'

const TrackedPopover = createParts(trackedPopover, popoverTags)

const OpenCount = defineComponent({
  setup() {
    const part = usePart(trackedPopover, 'count', 'span')
    return () => part()
  },
})

const app = (onClick?: (event: unknown) => void) => () =>
  h(TrackedPopover.Root, null, () => [
    h(TrackedPopover.Trigger, { onClick }, () => 'Open'),
    h(OpenCount),
    h(TrackedPopover.Portal, null, () =>
      h(TrackedPopover.Positioner, null, () => h(TrackedPopover.Popup, null, () => 'Content')),
    ),
  ])

async function mount(render: Component | (() => unknown)) {
  const container = document.createElement('div')
  document.body.append(container)
  const mounted = createApp(render as Component)
  mounted.mount(container)
  await nextTick()
  return {
    container,
    async act(fn: () => void) {
      fn()
      await nextTick()
      await nextTick()
    },
    unmount() {
      mounted.unmount()
      container.remove()
    },
  }
}

defineExtendSuite('Vue', {
  popover: (onClick) => mount(app(onClick)),
  popoverServerHtml: () => renderToString(createSSRApp(app())),
  switch: () => mount(() => h(Switch.Root, null, () => h(Switch.Thumb))),
})
