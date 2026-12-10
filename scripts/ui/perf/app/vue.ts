import { createApp, h, type App } from 'vue'
import { Accordion } from '@hamur/ui-vue/accordion'
import { AlertDialog } from '@hamur/ui-vue/alert-dialog'
import { Autocomplete } from '@hamur/ui-vue/autocomplete'
import { Collapsible } from '@hamur/ui-vue/collapsible'
import { Combobox } from '@hamur/ui-vue/combobox'
import { ContextMenu } from '@hamur/ui-vue/context-menu'
import { Dialog } from '@hamur/ui-vue/dialog'
import { Drawer } from '@hamur/ui-vue/drawer'
import { Menu } from '@hamur/ui-vue/menu'
import { Popover } from '@hamur/ui-vue/popover'
import { PreviewCard } from '@hamur/ui-vue/preview-card'
import { Select } from '@hamur/ui-vue/select'
import { Switch } from '@hamur/ui-vue/switch'
import { Tooltip } from '@hamur/ui-vue/tooltip'
import { install, type Kind } from './common'

let app: App | undefined
let container: HTMLElement | undefined

const trigger = { 'data-bench-trigger': '' }
const popup = { 'data-bench-popup': '' }

function fixture(kind: Kind, n: number) {
  const items = Array.from({ length: n }, (_, i) => i)
  const labels = items.map((i) => `Item ${i}`)
  const paragraphs = () => items.map((i) => h('p', { key: i, 'data-bench-item': '' }, `Item ${i}`))
  switch (kind) {
    case 'switches':
      return () =>
        items.map((i) =>
          h(
            'div',
            { key: i },
            h(Switch.Root, { class: 'switch' }, () => h(Switch.Thumb, { class: 'thumb' })),
          ),
        )
    case 'menu':
      return () =>
        h(Menu.Root, null, () => [
          h(Menu.Trigger, trigger, () => 'Open'),
          h(Menu.Portal, null, () =>
            h(Menu.Positioner, null, () =>
              h(Menu.Popup, null, () =>
                items.map((i) => h(Menu.Item, { key: i }, () => `Item ${i}`)),
              ),
            ),
          ),
        ])
    case 'dialog':
      return () =>
        h(Dialog.Root, null, () => [
          h(Dialog.Trigger, trigger, () => 'Open'),
          h(Dialog.Portal, null, () =>
            h(Dialog.Popup, null, () => [h(Dialog.Title, null, () => 'Title'), ...paragraphs()]),
          ),
        ])
    case 'alert-dialog':
      return () =>
        h(AlertDialog.Root, null, () => [
          h(AlertDialog.Trigger, trigger, () => 'Open'),
          h(AlertDialog.Portal, null, () =>
            h(AlertDialog.Popup, popup, () => [
              h(AlertDialog.Title, null, () => 'Title'),
              ...paragraphs(),
            ]),
          ),
        ])
    case 'drawer':
      return () =>
        h(Drawer.Root, null, () => [
          h(Drawer.Trigger, trigger, () => 'Open'),
          h(Drawer.Portal, null, () =>
            h(Drawer.Popup, popup, () => [h(Drawer.Title, null, () => 'Title'), ...paragraphs()]),
          ),
        ])
    case 'popover':
      return () =>
        h(Popover.Root, null, () => [
          h(Popover.Trigger, trigger, () => 'Open'),
          h(Popover.Portal, null, () =>
            h(Popover.Positioner, null, () => h(Popover.Popup, popup, paragraphs)),
          ),
        ])
    case 'tooltip':
      return () =>
        h(Tooltip.Root, null, () => [
          h(Tooltip.Trigger, { ...trigger, delay: 0, closeDelay: 0 }, () => 'Open'),
          h(Tooltip.Portal, null, () =>
            h(Tooltip.Positioner, null, () => h(Tooltip.Popup, popup, paragraphs)),
          ),
        ])
    case 'preview-card':
      return () =>
        h(PreviewCard.Root, null, () => [
          h(
            PreviewCard.Trigger,
            { ...trigger, href: '#bench', delay: 0, closeDelay: 0 },
            () => 'Open',
          ),
          h(PreviewCard.Portal, null, () =>
            h(PreviewCard.Positioner, null, () => h(PreviewCard.Popup, popup, paragraphs)),
          ),
        ])
    case 'context-menu':
      return () =>
        h(ContextMenu.Root, null, () => [
          h(ContextMenu.Trigger, trigger, () => 'Open'),
          h(ContextMenu.Portal, null, () =>
            h(ContextMenu.Positioner, null, () =>
              h(ContextMenu.Popup, null, () =>
                items.map((i) => h(ContextMenu.Item, { key: i }, () => `Item ${i}`)),
              ),
            ),
          ),
        ])
    case 'select':
      return () =>
        h(Select.Root, null, () => [
          h(Select.Trigger, trigger, () => h(Select.Value, { placeholder: 'Open' })),
          h(Select.Portal, null, () =>
            h(Select.Positioner, null, () =>
              h(Select.Popup, popup, () =>
                h(Select.List, null, () =>
                  labels.map((label) =>
                    h(Select.Item, { key: label, value: label }, () =>
                      h(Select.ItemText, null, () => label),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ])
    case 'combobox':
      return () =>
        h(Combobox.Root, { items: labels }, () => [
          h(Combobox.Input),
          h(Combobox.Trigger, trigger, () => 'Open'),
          h(Combobox.Portal, null, () =>
            h(Combobox.Positioner, null, () =>
              h(Combobox.Popup, popup, () =>
                h(Combobox.List, null, () =>
                  h(Combobox.Collection, null, {
                    default: (label: string) =>
                      h(Combobox.Item, { key: label, value: label }, () => label),
                  }),
                ),
              ),
            ),
          ),
        ])
    case 'autocomplete':
      return () =>
        h(Autocomplete.Root, { items: labels }, () => [
          h(Autocomplete.Input),
          h(Autocomplete.Trigger, trigger, () => 'Open'),
          h(Autocomplete.Portal, null, () =>
            h(Autocomplete.Positioner, null, () =>
              h(Autocomplete.Popup, popup, () =>
                h(Autocomplete.List, null, () =>
                  h(Autocomplete.Collection, null, {
                    default: (label: string) =>
                      h(Autocomplete.Item, { key: label, value: label }, () => label),
                  }),
                ),
              ),
            ),
          ),
        ])
    case 'accordion':
      return () =>
        h(Accordion.Root, null, () =>
          h(Accordion.Item, { value: 'bench' }, () => [
            h(Accordion.Header, null, () => h(Accordion.Trigger, trigger, () => 'Open')),
            h(Accordion.Panel, popup, paragraphs),
          ]),
        )
    case 'collapsible':
      return () =>
        h(Collapsible.Root, null, () => [
          h(Collapsible.Trigger, trigger, () => 'Open'),
          h(Collapsible.Panel, popup, paragraphs),
        ])
  }
}

install({
  name: 'next-vue',
  mount(kind, n) {
    container = document.createElement('div')
    document.body.append(container)
    const render = fixture(kind, n)
    app = createApp({ setup: () => render })
    app.mount(container)
  },
  unmount() {
    app?.unmount()
    container?.remove()
    app = undefined
    container = undefined
  },
})
