<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Menu } from '@hamur/ui-svelte/menu'
  import { Toolbar } from '@hamur/ui-svelte/toolbar'
  import { play } from './_play'

  type PartSnippetProps = { children?: Snippet; [key: string]: unknown }

  const INSERT = ['Table', 'Image', 'Divider']
  let last = $state('nothing yet')
</script>

{#snippet trigger({ children, ...props }: PartSnippetProps)}
  <Menu.Trigger {...props}>{@render children?.()}</Menu.Trigger>
{/snippet}

<div class="stack">
  <Toolbar.Root class="toolbar" aria-label="Formatting" {...play('Root')}>
    <Toolbar.Button class="toolbar-button" onclick={() => (last = 'Bold')} {...play('Button')}>Bold</Toolbar.Button>
    <Toolbar.Button class="toolbar-button" onclick={() => (last = 'Italic')} {...play('Button')}>Italic</Toolbar.Button>
    <Toolbar.Separator class="toolbar-separator" {...play('Separator')} />
    <Menu.Root>
      <Toolbar.Button class="toolbar-button" render={trigger} {...play('Button')}>Insert</Toolbar.Button>
      <Menu.Portal>
        <Menu.Positioner sideOffset={6} align="start">
          <Menu.Popup class="menu">
            {#each INSERT as name (name)}
              <Menu.Item class="menu-item" onclick={() => (last = 'Insert ' + name)}>{name}</Menu.Item>
            {/each}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  </Toolbar.Root>
  <p class="muted">Last pressed: {last}</p>
</div>
