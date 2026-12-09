import { createApp, Fragment, h, nextTick } from 'vue'
import { defineAgentSuite, LONG_LABEL } from '../../../tests/ui/src/agent'
import { Field } from '../src/field'
import { Popover } from '../src/popover'
import { Switch } from '../src/switch'

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve)))

const labelled = (label: string, props: Record<string, unknown> = {}) =>
  h(Switch.Root, { 'aria-label': label, ...props })

defineAgentSuite('Vue', {
  async mount(callbacks) {
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp({
      render: () =>
        h(Fragment, [
          h(Field.Root, null, () => [
            h(Field.Label, null, () => 'Email updates'),
            h(Switch.Root, { onCheckedChange: callbacks.onCheckedChange }),
          ]),
          labelled('Locked', { disabled: true }),
          h('div', { 'data-agent-secret': '' }, [labelled('Two-factor', { defaultChecked: true })]),
          h('div', { 'data-agent-hidden': '' }, [labelled('Internal flag')]),
          h('div', { 'data-agent-confirm': 'Deletes every message' }, [labelled('Purge inbox')]),
          h('div', { 'data-agent-hiden': '' }, [labelled('Misspelled')]),
          labelled('Twin'),
          labelled('Twin'),
          labelled(LONG_LABEL),
          h(Popover.Root, { onOpenChange: callbacks.onOpenChange }, () => [
            h(Popover.Trigger, null, () => 'Settings'),
            h(Popover.Portal, null, () =>
              h(Popover.Positioner, null, () =>
                h(Popover.Popup, { 'aria-label': 'Settings panel' }, () => [
                  labelled('Dark mode'),
                  h(Popover.Close, null, () => 'Close'),
                ]),
              ),
            ),
          ]),
        ]),
    })
    app.mount(container)
    await nextTick()
    await frame()
    return { container, unmount: () => app.unmount() }
  },
  async flush() {
    await nextTick()
    await frame()
  },
})
