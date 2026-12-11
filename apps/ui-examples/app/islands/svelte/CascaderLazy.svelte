<script lang="ts">
  import { Cascader } from '@hamur/ui-svelte/cascader'
  import { play } from './_play'

  const labels: Record<string, string> = {
    europe: 'Europe',
    france: 'France',
    paris: 'Paris',
    lyon: 'Lyon',
    germany: 'Germany',
    berlin: 'Berlin',
    asia: 'Asia',
    japan: 'Japan',
    tokyo: 'Tokyo',
    osaka: 'Osaka',
    antarctica: 'Antarctica',
  }
  // What the server would answer; the columns ask for a parent's children when it is highlighted.
  const server: Record<string, string[]> = {
    europe: ['france', 'germany'],
    france: ['paris', 'lyon'],
    germany: ['berlin'],
    asia: ['japan'],
    japan: ['tokyo', 'osaka'],
  }
  const roots = ['europe', 'asia', 'antarctica']
  
  function fetchChildren(value: string, signal: AbortSignal) {
    return new Promise<string[]>((resolve, reject) => {
      const timer = setTimeout(() => resolve(server[value]), 600)
      signal.addEventListener('abort', () => {
        clearTimeout(timer)
        reject(signal.reason)
      })
    })
  }

  let loaded = $state<Record<string, string[]>>({})
  // A new function when a load lands: the Root rebuilds its model when getItemChildren changes.
  const getItemChildren = $derived.by(() => {
    const current = loaded
    return (item: string) => current[item] ?? (server[item] ? null : undefined)
  })
  let value = $state<string | null>(null)
  const loadChildren = async (item: string, { signal }: { signal: AbortSignal }) => {
    const items = await fetchChildren(item, signal)
    loaded = { ...loaded, [item]: items }
    return items
  }
</script>

<div class="stack">
  <!-- No Trigger and no Popup: the columns are the control. null marks children not loaded yet. -->
  <Cascader.Root
    items={roots}
    {getItemChildren}
    itemToStringLabel={(item: string) => labels[item]}
    {loadChildren}
    {value}
    {...play('Root', { onValueChange: (next: string | null) => (value = next) })}
  >
    <Cascader.Label class="select-label" {...play('Label')}>Office</Cascader.Label>
    <Cascader.Columns class="cascader-columns inline" {...play('Columns')}>
      {#snippet children(columns)}
        {#each columns as column (column.level)}
          <Cascader.Column {column} class="cascader-column" {...play('Column')}>
            {#snippet children(items)}
              {#each items as item (item)}
                <Cascader.Item value={item} class="cascader-item" {...play('Item')}>
                  <Cascader.ItemText class="cascader-item-text" {...play('ItemText')} />
                  <Cascader.ItemIndicator class="cascader-item-indicator" {...play('ItemIndicator')}>
                    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                      <path d="M3 8.5l3 3 7-7" />
                    </svg>
                  </Cascader.ItemIndicator>
                  <Cascader.ItemIcon class="cascader-item-icon" {...play('ItemIcon')}>
                    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                      <path d="M6 4l4 4-4 4" />
                    </svg>
                  </Cascader.ItemIcon>
                </Cascader.Item>
              {/each}
            {/snippet}
          </Cascader.Column>
        {/each}
      {/snippet}
    </Cascader.Columns>
  </Cascader.Root>
  <p class="muted">Office: {value === null ? '(none)' : labels[value]}</p>
</div>
