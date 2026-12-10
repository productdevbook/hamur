<script lang="ts">
  import { Accordion } from '@hamur/ui-svelte/accordion'
  import { AlertDialog } from '@hamur/ui-svelte/alert-dialog'
  import { Autocomplete } from '@hamur/ui-svelte/autocomplete'
  import { Collapsible } from '@hamur/ui-svelte/collapsible'
  import { Combobox } from '@hamur/ui-svelte/combobox'
  import { ContextMenu } from '@hamur/ui-svelte/context-menu'
  import { Dialog } from '@hamur/ui-svelte/dialog'
  import { Drawer } from '@hamur/ui-svelte/drawer'
  import { Menu } from '@hamur/ui-svelte/menu'
  import { Popover } from '@hamur/ui-svelte/popover'
  import { PreviewCard } from '@hamur/ui-svelte/preview-card'
  import { Select } from '@hamur/ui-svelte/select'
  import { Switch } from '@hamur/ui-svelte/switch'
  import { Tooltip } from '@hamur/ui-svelte/tooltip'

  let { kind, n }: { kind: string; n: number } = $props()
  const items = Array.from({ length: n }, (_, i) => i)
  const labels = items.map((i) => `Item ${i}`)
</script>

{#snippet paragraphs()}
  {#each items as i (i)}
    <p data-bench-item="">Item {i}</p>
  {/each}
{/snippet}

{#if kind === 'switches'}
  {#each items as i (i)}
    <div>
      <Switch.Root class="switch"><Switch.Thumb class="thumb" /></Switch.Root>
    </div>
  {/each}
{:else if kind === 'menu'}
  <Menu.Root>
    <Menu.Trigger data-bench-trigger="">Open</Menu.Trigger>
    <Menu.Portal>
      <Menu.Positioner>
        <Menu.Popup>
          {#each items as i (i)}
            <Menu.Item>Item {i}</Menu.Item>
          {/each}
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
{:else if kind === 'dialog'}
  <Dialog.Root>
    <Dialog.Trigger data-bench-trigger="">Open</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Popup>
        <Dialog.Title>Title</Dialog.Title>
        {#each items as i (i)}
          <p data-bench-item="">Item {i}</p>
        {/each}
      </Dialog.Popup>
    </Dialog.Portal>
  </Dialog.Root>
{:else if kind === 'alert-dialog'}
  <AlertDialog.Root>
    <AlertDialog.Trigger data-bench-trigger="">Open</AlertDialog.Trigger>
    <AlertDialog.Portal>
      <AlertDialog.Popup data-bench-popup="">
        <AlertDialog.Title>Title</AlertDialog.Title>
        {@render paragraphs()}
      </AlertDialog.Popup>
    </AlertDialog.Portal>
  </AlertDialog.Root>
{:else if kind === 'drawer'}
  <Drawer.Root>
    <Drawer.Trigger data-bench-trigger="">Open</Drawer.Trigger>
    <Drawer.Portal>
      <Drawer.Popup data-bench-popup="">
        <Drawer.Title>Title</Drawer.Title>
        {@render paragraphs()}
      </Drawer.Popup>
    </Drawer.Portal>
  </Drawer.Root>
{:else if kind === 'popover'}
  <Popover.Root>
    <Popover.Trigger data-bench-trigger="">Open</Popover.Trigger>
    <Popover.Portal>
      <Popover.Positioner>
        <Popover.Popup data-bench-popup="">{@render paragraphs()}</Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  </Popover.Root>
{:else if kind === 'tooltip'}
  <Tooltip.Root>
    <Tooltip.Trigger data-bench-trigger="" delay={0} closeDelay={0}>Open</Tooltip.Trigger>
    <Tooltip.Portal>
      <Tooltip.Positioner>
        <Tooltip.Popup data-bench-popup="">{@render paragraphs()}</Tooltip.Popup>
      </Tooltip.Positioner>
    </Tooltip.Portal>
  </Tooltip.Root>
{:else if kind === 'preview-card'}
  <PreviewCard.Root>
    <PreviewCard.Trigger data-bench-trigger="" href="#bench" delay={0} closeDelay={0}>
      Open
    </PreviewCard.Trigger>
    <PreviewCard.Portal>
      <PreviewCard.Positioner>
        <PreviewCard.Popup data-bench-popup="">{@render paragraphs()}</PreviewCard.Popup>
      </PreviewCard.Positioner>
    </PreviewCard.Portal>
  </PreviewCard.Root>
{:else if kind === 'context-menu'}
  <ContextMenu.Root>
    <ContextMenu.Trigger data-bench-trigger="">Open</ContextMenu.Trigger>
    <ContextMenu.Portal>
      <ContextMenu.Positioner>
        <ContextMenu.Popup>
          {#each items as i (i)}
            <ContextMenu.Item>Item {i}</ContextMenu.Item>
          {/each}
        </ContextMenu.Popup>
      </ContextMenu.Positioner>
    </ContextMenu.Portal>
  </ContextMenu.Root>
{:else if kind === 'select'}
  <Select.Root>
    <Select.Trigger data-bench-trigger=""><Select.Value placeholder="Open" /></Select.Trigger>
    <Select.Portal>
      <Select.Positioner>
        <Select.Popup data-bench-popup="">
          <Select.List>
            {#each labels as label (label)}
              <Select.Item value={label}><Select.ItemText>{label}</Select.ItemText></Select.Item>
            {/each}
          </Select.List>
        </Select.Popup>
      </Select.Positioner>
    </Select.Portal>
  </Select.Root>
{:else if kind === 'combobox'}
  <Combobox.Root items={labels}>
    <Combobox.Input />
    <Combobox.Trigger data-bench-trigger="">Open</Combobox.Trigger>
    <Combobox.Portal>
      <Combobox.Positioner>
        <Combobox.Popup data-bench-popup="">
          <Combobox.List>
            <Combobox.Collection>
              {#snippet children(label: string)}
                <Combobox.Item value={label}>{label}</Combobox.Item>
              {/snippet}
            </Combobox.Collection>
          </Combobox.List>
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
  </Combobox.Root>
{:else if kind === 'autocomplete'}
  <Autocomplete.Root items={labels}>
    <Autocomplete.Input />
    <Autocomplete.Trigger data-bench-trigger="">Open</Autocomplete.Trigger>
    <Autocomplete.Portal>
      <Autocomplete.Positioner>
        <Autocomplete.Popup data-bench-popup="">
          <Autocomplete.List>
            <Autocomplete.Collection>
              {#snippet children(label: string)}
                <Autocomplete.Item value={label}>{label}</Autocomplete.Item>
              {/snippet}
            </Autocomplete.Collection>
          </Autocomplete.List>
        </Autocomplete.Popup>
      </Autocomplete.Positioner>
    </Autocomplete.Portal>
  </Autocomplete.Root>
{:else if kind === 'accordion'}
  <Accordion.Root>
    <Accordion.Item value="bench">
      <Accordion.Header>
        <Accordion.Trigger data-bench-trigger="">Open</Accordion.Trigger>
      </Accordion.Header>
      <Accordion.Panel data-bench-popup="">{@render paragraphs()}</Accordion.Panel>
    </Accordion.Item>
  </Accordion.Root>
{:else if kind === 'collapsible'}
  <Collapsible.Root>
    <Collapsible.Trigger data-bench-trigger="">Open</Collapsible.Trigger>
    <Collapsible.Panel data-bench-popup="">{@render paragraphs()}</Collapsible.Panel>
  </Collapsible.Root>
{/if}
