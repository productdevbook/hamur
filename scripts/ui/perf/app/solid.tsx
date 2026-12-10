import { For, flush } from 'solid-js'
import { render } from '@solidjs/web'
import { Accordion } from '@hamur/ui-solid/accordion'
import { AlertDialog } from '@hamur/ui-solid/alert-dialog'
import { Autocomplete } from '@hamur/ui-solid/autocomplete'
import { Collapsible } from '@hamur/ui-solid/collapsible'
import { Combobox } from '@hamur/ui-solid/combobox'
import { ContextMenu } from '@hamur/ui-solid/context-menu'
import { Dialog } from '@hamur/ui-solid/dialog'
import { Drawer } from '@hamur/ui-solid/drawer'
import { Menu } from '@hamur/ui-solid/menu'
import { Popover } from '@hamur/ui-solid/popover'
import { PreviewCard } from '@hamur/ui-solid/preview-card'
import { Select } from '@hamur/ui-solid/select'
import { Switch } from '@hamur/ui-solid/switch'
import { Tooltip } from '@hamur/ui-solid/tooltip'
import { install, type Kind } from './common'

let dispose: (() => void) | undefined
let container: HTMLElement | undefined

function Fixture(props: { kind: Kind; n: number }) {
  const items = Array.from({ length: props.n }, (_, i) => i)
  const labels = items.map((i) => `Item ${i}`)
  const paragraphs = () => <For each={items}>{(i) => <p data-bench-item="">Item {i}</p>}</For>
  switch (props.kind) {
    case 'switches':
      return (
        <For each={items}>
          {() => (
            <div>
              <Switch.Root class="switch">
                <Switch.Thumb class="thumb" />
              </Switch.Root>
            </div>
          )}
        </For>
      )
    case 'menu':
      return (
        <Menu.Root>
          <Menu.Trigger data-bench-trigger="">Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <For each={items}>{(i) => <Menu.Item>Item {i}</Menu.Item>}</For>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      )
    case 'dialog':
      return (
        <Dialog.Root>
          <Dialog.Trigger data-bench-trigger="">Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Title>Title</Dialog.Title>
              <For each={items}>{(i) => <p data-bench-item="">Item {i}</p>}</For>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      )
    case 'alert-dialog':
      return (
        <AlertDialog.Root>
          <AlertDialog.Trigger data-bench-trigger="">Open</AlertDialog.Trigger>
          <AlertDialog.Portal>
            <AlertDialog.Popup data-bench-popup="">
              <AlertDialog.Title>Title</AlertDialog.Title>
              {paragraphs()}
            </AlertDialog.Popup>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      )
    case 'drawer':
      return (
        <Drawer.Root>
          <Drawer.Trigger data-bench-trigger="">Open</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Popup data-bench-popup="">
              <Drawer.Title>Title</Drawer.Title>
              {paragraphs()}
            </Drawer.Popup>
          </Drawer.Portal>
        </Drawer.Root>
      )
    case 'popover':
      return (
        <Popover.Root>
          <Popover.Trigger data-bench-trigger="">Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-bench-popup="">{paragraphs()}</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      )
    case 'tooltip':
      return (
        <Tooltip.Root>
          <Tooltip.Trigger data-bench-trigger="" delay={0} closeDelay={0}>
            Open
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner>
              <Tooltip.Popup data-bench-popup="">{paragraphs()}</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      )
    case 'preview-card':
      return (
        <PreviewCard.Root>
          <PreviewCard.Trigger data-bench-trigger="" href="#bench" delay={0} closeDelay={0}>
            Open
          </PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup data-bench-popup="">{paragraphs()}</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      )
    case 'context-menu':
      return (
        <ContextMenu.Root>
          <ContextMenu.Trigger data-bench-trigger="">Open</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <For each={items}>{(i) => <ContextMenu.Item>Item {i}</ContextMenu.Item>}</For>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      )
    case 'select':
      return (
        <Select.Root>
          <Select.Trigger data-bench-trigger="">
            <Select.Value placeholder="Open" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-bench-popup="">
                <Select.List>
                  <For each={labels}>
                    {(label) => (
                      <Select.Item value={label}>
                        <Select.ItemText>{label}</Select.ItemText>
                      </Select.Item>
                    )}
                  </For>
                </Select.List>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      )
    case 'combobox':
      return (
        <Combobox.Root items={labels}>
          <Combobox.Input />
          <Combobox.Trigger data-bench-trigger="">Open</Combobox.Trigger>
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup data-bench-popup="">
                <Combobox.List>
                  <Combobox.Collection>
                    {(label: string) => <Combobox.Item value={label}>{label}</Combobox.Item>}
                  </Combobox.Collection>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      )
    case 'autocomplete':
      return (
        <Autocomplete.Root items={labels}>
          <Autocomplete.Input />
          <Autocomplete.Trigger data-bench-trigger="">Open</Autocomplete.Trigger>
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup data-bench-popup="">
                <Autocomplete.List>
                  <Autocomplete.Collection>
                    {(label: string) => (
                      <Autocomplete.Item value={label}>{label}</Autocomplete.Item>
                    )}
                  </Autocomplete.Collection>
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      )
    case 'accordion':
      return (
        <Accordion.Root>
          <Accordion.Item value="bench">
            <Accordion.Header>
              <Accordion.Trigger data-bench-trigger="">Open</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel data-bench-popup="">{paragraphs()}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      )
    case 'collapsible':
      return (
        <Collapsible.Root>
          <Collapsible.Trigger data-bench-trigger="">Open</Collapsible.Trigger>
          <Collapsible.Panel data-bench-popup="">{paragraphs()}</Collapsible.Panel>
        </Collapsible.Root>
      )
  }
}

install({
  name: 'next-solid',
  mount(kind, n) {
    container = document.createElement('div')
    document.body.append(container)
    dispose = render(() => <Fixture kind={kind} n={n} />, container)
    // Solid 2 commits on its own microtask flush; flush now so the DOM is there on return, as the
    // other columns' synchronous renders are.
    flush()
  },
  unmount() {
    dispose?.()
    flush()
    container?.remove()
    dispose = undefined
    container = undefined
  },
})
