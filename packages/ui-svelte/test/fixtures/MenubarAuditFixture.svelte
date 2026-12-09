<script lang="ts">
  import { DirectionProvider } from '../../src/direction-provider'
  import { Menu } from '../../src/menu'
  import { Menubar } from '../../src/menubar'
  import MenubarContextProbe from './MenubarContextProbe.svelte'
  import MenubarStrictProbe from './MenubarStrictProbe.svelte'

  let { variant = 'main', root = {}, edit = {}, refs = $bindable({}) }: Record<string, any> = $props()
</script>

{#snippet menus()}
  <Menu.Root>
    <Menu.Trigger data-testid="file" bind:ref={refs.file}>File</Menu.Trigger>
    <Menu.Portal>
      <Menu.Positioner>
        <Menu.Popup data-testid="file-popup">
          <Menu.Item data-testid="file-item">New</Menu.Item>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
  <Menu.Root {...edit}>
    <Menu.Trigger data-testid="edit" bind:ref={refs.edit}>Edit</Menu.Trigger>
    <Menu.Portal>
      <Menu.Positioner>
        <Menu.Popup data-testid="edit-popup">
          <Menu.Item data-testid="edit-item">Copy</Menu.Item>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
  <Menu.Root>
    <Menu.Trigger data-testid="view" bind:ref={refs.view}>View</Menu.Trigger>
    <Menu.Portal>
      <Menu.Positioner>
        <Menu.Popup data-testid="view-popup">
          <Menu.Item data-testid="view-item">Zoom</Menu.Item>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
  <MenubarContextProbe />
{/snippet}

{#if variant === 'main'}
  <Menubar data-testid="root" bind:ref={refs.root} {...root}>
    {@render menus()}
  </Menubar>
{:else if variant === 'direction'}
  <DirectionProvider direction="rtl">
    <Menubar data-testid="root" {...root}>
      {@render menus()}
    </Menubar>
  </DirectionProvider>
{:else if variant === 'render'}
  <Menubar data-testid="root" {...root}>
    {#snippet render(props: Record<string, any>, state: Record<string, any>)}
      <section {...props} data-seen={`${state.orientation}-${state.modal}-${state.hasSubmenuOpen}`}>
        {@render menus()}
      </section>
    {/snippet}
  </Menubar>
{:else if variant === 'outside'}
  <MenubarStrictProbe />
{/if}
