<script lang="ts">
  import { Treegrid } from '@hamur/ui-svelte/treegrid'
  import { play } from './_play'

  interface Entry {
    name: string
    size: string
    modified: string
    children?: string[] | null
  }

  const entries: Record<string, Entry> = {
    src: { name: 'src', size: '--', modified: 'Nov 28', children: ['components', 'index'] },
    components: { name: 'components', size: '--', modified: 'Nov 24', children: ['button', 'dialog'] },
    button: { name: 'Button.tsx', size: '4.2 KB', modified: 'Nov 24' },
    dialog: { name: 'Dialog.tsx', size: '9.8 KB', modified: 'Nov 21' },
    index: { name: 'index.ts', size: '1.1 KB', modified: 'Nov 28' },
    public: { name: 'public', size: '--', modified: 'Nov 12', children: ['favicon'] },
    favicon: { name: 'favicon.svg', size: '1.9 KB', modified: 'Nov 12' },
    docs: { name: 'docs', size: '--', modified: 'Nov 30', children: null },
    guide: { name: 'guide.md', size: '12 KB', modified: 'Nov 30' },
    api: { name: 'api.md', size: '31 KB', modified: 'Nov 29' },
    package: { name: 'package.json', size: '1.4 KB', modified: 'Nov 27' },
    readme: { name: 'README.md', size: '3.6 KB', modified: 'Nov 2' },
  }

  const top = ['src', 'public', 'docs', 'package', 'readme']

  // What the server holds: Docs is not loaded until it opens.
  const server: Record<string, string[]> = { docs: ['guide', 'api'] }

  function fetchChildren(item: string, signal: AbortSignal) {
    return new Promise<string[]>((resolve, reject) => {
      const timer = setTimeout(() => resolve(server[item]), 600)
      signal.addEventListener('abort', () => {
        clearTimeout(timer)
        reject(signal.reason)
      })
    })
  }

  let value = $state<string[]>(['button'])
  let loaded = $state<Record<string, string[]>>({})
  const getItemChildren = $derived((item: string) => loaded[item] ?? entries[item].children)
  const itemToStringLabel = (item: string) => entries[item].name
  async function loadChildren(item: string, { signal }: { signal: AbortSignal }) {
    const children = await fetchChildren(item, signal)
    loaded = { ...loaded, [item]: children }
    return children
  }
</script>

{#snippet check()}
  <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
    <path class="treegrid-check-mark" d="M3 8.5l3.5 3.5 6.5-8" />
    <path class="treegrid-check-dash" d="M4 8h8" />
  </svg>
{/snippet}

<div class="stack">
  <Treegrid.Root
    class="treegrid"
    items={top}
    {getItemChildren}
    {itemToStringLabel}
    {loadChildren}
    defaultExpanded={['src', 'components']}
    selectable
    multiple
    cascade
    {value}
    {...play('Root', { onValueChange: (next: string[]) => (value = next) })}
  >
    <Treegrid.Caption class="treegrid-caption" {...play('Caption')}>Project files</Treegrid.Caption>
    <Treegrid.Header {...play('Header')}>
      <Treegrid.Row {...play('Row')}>
        <Treegrid.ColumnHeader class="treegrid-head" {...play('ColumnHeader')}>
          <span class="treegrid-name">
            <Treegrid.SelectAllCheckbox class="treegrid-checkbox" {...play('SelectAllCheckbox')}>
              <Treegrid.CheckboxIndicator class="treegrid-check" {...play('CheckboxIndicator')}>
                {@render check()}
              </Treegrid.CheckboxIndicator>
            </Treegrid.SelectAllCheckbox>
            Name
          </span>
        </Treegrid.ColumnHeader>
        <Treegrid.ColumnHeader class="treegrid-head treegrid-number" {...play('ColumnHeader')}>Size</Treegrid.ColumnHeader>
        <Treegrid.ColumnHeader class="treegrid-head" {...play('ColumnHeader')}>Modified</Treegrid.ColumnHeader>
      </Treegrid.Row>
    </Treegrid.Header>
    <Treegrid.Body {...play('Body')}>
      {#snippet children(rows)}
        {#each rows as row (row.value)}
          <Treegrid.Row {row} class="treegrid-row" {...play('Row')}>
            <Treegrid.RowHeader class="treegrid-cell" {...play('RowHeader')}>
              <span class="treegrid-name">
                <Treegrid.RowToggle keepMounted class="treegrid-toggle" {...play('RowToggle')}>
                  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M6 4l4 4-4 4" /></svg>
                </Treegrid.RowToggle>
                <Treegrid.RowCheckbox class="treegrid-checkbox" {...play('RowCheckbox')}>
                  <Treegrid.CheckboxIndicator class="treegrid-check" {...play('CheckboxIndicator')}>
                    {@render check()}
                  </Treegrid.CheckboxIndicator>
                </Treegrid.RowCheckbox>
                {entries[row.value].name}
              </span>
            </Treegrid.RowHeader>
            <Treegrid.Cell class="treegrid-cell treegrid-number" {...play('Cell')}>{entries[row.value].size}</Treegrid.Cell>
            <Treegrid.Cell class="treegrid-cell" {...play('Cell')}>{entries[row.value].modified}</Treegrid.Cell>
          </Treegrid.Row>
        {/each}
      {/snippet}
    </Treegrid.Body>
  </Treegrid.Root>
  <p class="muted">Selected: {value.join(', ') || 'none'}</p>
</div>
