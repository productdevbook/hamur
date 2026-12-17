import { createMemo, createSignal } from 'solid-js'
import { Treegrid } from '@hamur/ui-solid/treegrid'
import { play } from './_play'

interface Entry {
  name: string
  size: string
  modified: string
  children?: string[] | null
}

const entries: Record<string, Entry> = {
  src: { name: 'src', size: '--', modified: 'Nov 28', children: ['components', 'index'] },
  components: {
    name: 'components',
    size: '--',
    modified: 'Nov 24',
    children: ['button', 'dialog'],
  },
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

function Check() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
      <path class="treegrid-check-mark" d="M3 8.5l3.5 3.5 6.5-8" />
      <path class="treegrid-check-dash" d="M4 8h8" />
    </svg>
  )
}

export default function TreegridExample() {
  const [value, setValue] = createSignal<string[]>(['button'])
  const [loaded, setLoaded] = createSignal<Record<string, string[]>>({})
  const getItemChildren = createMemo(() => {
    const current = loaded()
    return (item: string) => current[item] ?? entries[item].children
  })
  return (
    <div class="stack">
      <Treegrid.Root
        class="treegrid"
        items={top}
        getItemChildren={getItemChildren()}
        itemToStringLabel={(item: string) => entries[item].name}
        loadChildren={async (item: string, { signal }: { signal: AbortSignal }) => {
          const children = await fetchChildren(item, signal)
          setLoaded((previous) => ({ ...previous, [item]: children }))
          return children
        }}
        defaultExpanded={['src', 'components']}
        selectable
        multiple
        cascade
        value={value()}
        {...play('Root', { onValueChange: (next: string[]) => setValue(next) })}
      >
        <Treegrid.Caption class="treegrid-caption" {...play('Caption')}>
          Project files
        </Treegrid.Caption>
        <Treegrid.Header {...play('Header')}>
          <Treegrid.Row {...play('Row')}>
            <Treegrid.ColumnHeader class="treegrid-head" {...play('ColumnHeader')}>
              <span class="treegrid-name">
                <Treegrid.SelectAllCheckbox
                  class="treegrid-checkbox"
                  {...play('SelectAllCheckbox')}
                >
                  <Treegrid.CheckboxIndicator class="treegrid-check" {...play('CheckboxIndicator')}>
                    <Check />
                  </Treegrid.CheckboxIndicator>
                </Treegrid.SelectAllCheckbox>
                Name
              </span>
            </Treegrid.ColumnHeader>
            <Treegrid.ColumnHeader class="treegrid-head treegrid-number" {...play('ColumnHeader')}>
              Size
            </Treegrid.ColumnHeader>
            <Treegrid.ColumnHeader class="treegrid-head" {...play('ColumnHeader')}>
              Modified
            </Treegrid.ColumnHeader>
          </Treegrid.Row>
        </Treegrid.Header>
        <Treegrid.Body {...play('Body')}>
          {(row: { value: string }) => (
            <Treegrid.Row row={row as never} class="treegrid-row" {...play('Row')}>
              <Treegrid.RowHeader class="treegrid-cell" {...play('RowHeader')}>
                <span class="treegrid-name">
                  <Treegrid.RowToggle keepMounted class="treegrid-toggle" {...play('RowToggle')}>
                    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                      <path d="M6 4l4 4-4 4" />
                    </svg>
                  </Treegrid.RowToggle>
                  <Treegrid.RowCheckbox class="treegrid-checkbox" {...play('RowCheckbox')}>
                    <Treegrid.CheckboxIndicator
                      class="treegrid-check"
                      {...play('CheckboxIndicator')}
                    >
                      <Check />
                    </Treegrid.CheckboxIndicator>
                  </Treegrid.RowCheckbox>
                  {entries[row.value].name}
                </span>
              </Treegrid.RowHeader>
              <Treegrid.Cell class="treegrid-cell treegrid-number" {...play('Cell')}>
                {entries[row.value].size}
              </Treegrid.Cell>
              <Treegrid.Cell class="treegrid-cell" {...play('Cell')}>
                {entries[row.value].modified}
              </Treegrid.Cell>
            </Treegrid.Row>
          )}
        </Treegrid.Body>
      </Treegrid.Root>
      <p class="muted">Selected: {value().join(', ') || 'none'}</p>
    </div>
  )
}
