import * as React from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import type { Adapter, Kind } from './common'

/** The component namespaces of one React package (upstream or Next React). */
export type ReactLib = Record<
  | 'Accordion'
  | 'AlertDialog'
  | 'Autocomplete'
  | 'Collapsible'
  | 'Combobox'
  | 'ContextMenu'
  | 'Dialog'
  | 'Drawer'
  | 'Menu'
  | 'Popover'
  | 'PreviewCard'
  | 'Select'
  | 'Switch'
  | 'Tooltip',
  any
>

/** The popup content of the fixtures without items of their own (a call, not a component). */
const paragraphs = (n: number) =>
  Array.from({ length: n }, (_, i) => (
    <p key={i} data-bench-item="">
      Item {i}
    </p>
  ))

function Fixture({ lib, kind, n }: { lib: ReactLib; kind: Kind; n: number }) {
  const items = Array.from({ length: n }, (_, i) => i)
  const labels = items.map((i) => `Item ${i}`)
  const {
    Accordion,
    AlertDialog,
    Autocomplete,
    Collapsible,
    Combobox,
    ContextMenu,
    Dialog,
    Drawer,
    Menu,
    Popover,
    PreviewCard,
    Select,
    Switch,
    Tooltip,
  } = lib
  switch (kind) {
    case 'switches':
      return (
        <>
          {items.map((i) => (
            <div key={i}>
              <Switch.Root className="switch">
                <Switch.Thumb className="thumb" />
              </Switch.Root>
            </div>
          ))}
        </>
      )
    case 'menu':
      return (
        <Menu.Root>
          <Menu.Trigger data-bench-trigger="">Open</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                {items.map((i) => (
                  <Menu.Item key={i}>Item {i}</Menu.Item>
                ))}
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
              {paragraphs(n)}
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
              {paragraphs(n)}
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
              {paragraphs(n)}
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
              <Popover.Popup data-bench-popup="">{paragraphs(n)}</Popover.Popup>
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
              <Tooltip.Popup data-bench-popup="">{paragraphs(n)}</Tooltip.Popup>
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
              <PreviewCard.Popup data-bench-popup="">{paragraphs(n)}</PreviewCard.Popup>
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
                {items.map((i) => (
                  <ContextMenu.Item key={i}>Item {i}</ContextMenu.Item>
                ))}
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
                  {labels.map((label) => (
                    <Select.Item key={label} value={label}>
                      <Select.ItemText>{label}</Select.ItemText>
                    </Select.Item>
                  ))}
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
                    {(label: string) => (
                      <Combobox.Item key={label} value={label}>
                        {label}
                      </Combobox.Item>
                    )}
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
                      <Autocomplete.Item key={label} value={label}>
                        {label}
                      </Autocomplete.Item>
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
            <Accordion.Panel data-bench-popup="">{paragraphs(n)}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      )
    case 'collapsible':
      return (
        <Collapsible.Root>
          <Collapsible.Trigger data-bench-trigger="">Open</Collapsible.Trigger>
          <Collapsible.Panel data-bench-popup="">{paragraphs(n)}</Collapsible.Panel>
        </Collapsible.Root>
      )
  }
}

export function reactAdapter(name: string, lib: ReactLib): Adapter {
  let root: Root | undefined
  let container: HTMLElement | undefined

  return {
    name,
    mount(kind, n) {
      container = document.createElement('div')
      document.body.append(container)
      root = createRoot(container)
      flushSync(() => root!.render(<Fixture lib={lib} kind={kind} n={n} />))
    },
    unmount() {
      flushSync(() => root?.unmount())
      container?.remove()
      root = undefined
      container = undefined
    },
  }
}
