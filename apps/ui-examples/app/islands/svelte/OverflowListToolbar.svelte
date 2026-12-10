<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Menu } from '@hamur/ui-svelte/menu'
  import { OverflowList } from '@hamur/ui-svelte/overflow-list'
  import { Toolbar } from '@hamur/ui-svelte/toolbar'
  import { play } from './_play'

  type PartSnippetProps = { children?: Snippet; [key: string]: unknown }

  const actions = ['Bold', 'Italic', 'Underline', 'Strike', 'Code', 'Link', 'Quote']
  let last = $state('nothing yet')
</script>

{#snippet list({ children, ...props }: PartSnippetProps)}
  <OverflowList.Root labels={{ indicator: '{count} more items' }} {...props} {...play('Root')}>{@render children?.()}</OverflowList.Root>
{/snippet}

{#snippet button({ children, ...props }: PartSnippetProps)}
  <Toolbar.Button {...props}>{@render children?.()}</Toolbar.Button>
{/snippet}

{#snippet trigger({ children, ...props }: PartSnippetProps)}
  <Menu.Trigger {...props}>{@render children?.()}</Menu.Trigger>
{/snippet}

<div class="stack">
  <div class="overflow-list-frame">
    <Toolbar.Root class="toolbar overflow-list-toolbar" aria-label="Formatting" render={list}>
      {#each actions as action (action)}
        <OverflowList.Item
          value={action}
          class="toolbar-button"
          render={button}
          onclick={() => (last = action)}
          {...play('Item')}
        >
          {action}
        </OverflowList.Item>
      {/each}
      <OverflowList.Indicator class="overflow-list-indicator" {...play('Indicator')}>
        {#snippet children(state)}
          <Menu.Root>
            <Toolbar.Button class="toolbar-button" aria-label={state.label} render={trigger}>
              {state.hiddenCount} more
            </Toolbar.Button>
            <Menu.Portal>
              <Menu.Positioner sideOffset={6}>
                <Menu.Popup class="menu">
                  <OverflowList.HiddenItems>
                    {#snippet children(entry)}
                      <Menu.Item class="menu-item" onclick={() => (last = entry.value ?? '')}>
                        {entry.value}
                      </Menu.Item>
                    {/snippet}
                  </OverflowList.HiddenItems>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        {/snippet}
      </OverflowList.Indicator>
    </Toolbar.Root>
  </div>
  <p class="muted">Last pressed: {last}</p>
</div>
