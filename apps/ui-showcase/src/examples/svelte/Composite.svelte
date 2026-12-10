<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Composite } from '@hamur/ui-svelte/composite'
  import { play } from '../play'

  let last = $state('nothing yet')
</script>

{#snippet button({ children, ...props }: { children?: Snippet; [key: string]: unknown })}
  <button type="button" {...props}>{@render children?.()}</button>
{/snippet}

{#snippet input(props: Record<string, unknown>)}
  <input {...props} />
{/snippet}

<div class="stack">
  <Composite.Root
    class="toolbar"
    role="toolbar"
    aria-label="Text formatting"
    orientation="horizontal"
    enableHomeAndEndKeys
    {...play('Root')}
  >
    <Composite.Item class="toolbar-button" render={button} onclick={() => (last = 'Bold')} {...play('Item')}>
      Bold
    </Composite.Item>
    <Composite.Item class="toolbar-button" render={button} onclick={() => (last = 'Italic')} {...play('Item')}>
      Italic
    </Composite.Item>
    <Composite.Item class="toolbar-button" render={button} onclick={() => (last = 'Underline')} {...play('Item')}>
      Underline
    </Composite.Item>
    <Composite.Item class="toolbar-button" render={button} disabled {...play('Item')}>Strike</Composite.Item>
    <Composite.Item class="input toolbar-input" render={input} aria-label="Font size" value="14" {...play('Item')} />
  </Composite.Root>
  <p class="muted">Last pressed: {last}</p>
</div>
