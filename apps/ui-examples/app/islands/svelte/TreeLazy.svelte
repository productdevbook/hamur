<script lang="ts">
  import { Tree } from '@hamur/ui-svelte/tree'
  import { play } from './_play'

  interface File {
    value: string
    label: string
  }

  const folders = [
    { value: 'reports', label: 'Reports' },
    { value: 'invoices', label: 'Invoices' },
    { value: 'drafts', label: 'Drafts' },
  ]

  // What the server holds: Drafts is empty, so it turns into a leaf once loaded.
  const server: Record<string, File[]> = {
    reports: [
      { value: 'q1', label: 'Q1 2026.pdf' },
      { value: 'q2', label: 'Q2 2026.pdf' },
    ],
    invoices: [{ value: 'inv-104', label: 'Invoice 104.pdf' }],
    drafts: [],
  }

  function fetchChildren(value: string, signal: AbortSignal) {
    return new Promise<File[]>((resolve, reject) => {
      const timer = setTimeout(() => resolve(server[value]), 600)
      signal.addEventListener('abort', () => {
        clearTimeout(timer)
        reject(signal.reason)
      })
    })
  }

  let loaded = $state<Record<string, File[]>>({})
  async function loadChildren(value: string, { signal }: { signal: AbortSignal }) {
    const children = await fetchChildren(value, signal)
    loaded = { ...loaded, [value]: children }
    return children.map((child) => child.value)
  }
</script>

<Tree.Root class="tree" aria-label="Documents" {loadChildren} {...play('Root')}>
  {#each folders as folder (folder.value)}
    <Tree.Item value={folder.value} expandable class="tree-item" {...play('Item')}>
      <Tree.ItemContent class="tree-row" {...play('ItemContent')}>
        <Tree.ItemToggle keepMounted class="tree-toggle" {...play('ItemToggle')}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M6 4l4 4-4 4" /></svg>
        </Tree.ItemToggle>
        <Tree.ItemText class="tree-text" {...play('ItemText')}>{folder.label}</Tree.ItemText>
      </Tree.ItemContent>
      {#if loaded[folder.value]?.length}
        <Tree.Group class="tree-group" {...play('Group')}>
          {#each loaded[folder.value] as file (file.value)}
            <Tree.Item value={file.value} class="tree-item" {...play('Item')}>
              <Tree.ItemContent class="tree-row" {...play('ItemContent')}>
                <Tree.ItemToggle keepMounted class="tree-toggle" {...play('ItemToggle')} />
                <Tree.ItemText class="tree-text" {...play('ItemText')}>{file.label}</Tree.ItemText>
              </Tree.ItemContent>
            </Tree.Item>
          {/each}
        </Tree.Group>
      {/if}
    </Tree.Item>
  {/each}
</Tree.Root>
