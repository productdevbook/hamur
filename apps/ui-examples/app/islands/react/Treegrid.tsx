import * as React from 'react'
import { Treegrid } from '@hamur/ui-react/treegrid'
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
      <path className="treegrid-check-mark" d="M3 8.5l3.5 3.5 6.5-8" />
      <path className="treegrid-check-dash" d="M4 8h8" />
    </svg>
  )
}

export default function TreegridExample() {
  const [value, setValue] = React.useState<string[]>(['button'])
  const [loaded, setLoaded] = React.useState<Record<string, string[]>>({})
  return (
    <div className="stack">
      <Treegrid.Root
        className="treegrid"
        items={top}
        getItemChildren={(item: string) => loaded[item] ?? entries[item].children}
        itemToStringLabel={(item: string) => entries[item].name}
        loadChildren={async (item: string, { signal }) => {
          const children = await fetchChildren(item, signal)
          setLoaded((previous) => ({ ...previous, [item]: children }))
          return children
        }}
        defaultExpanded={['src', 'components']}
        selectable
        multiple
        cascade
        value={value}
        {...play('Root', { onValueChange: setValue })}
      >
        <Treegrid.Caption className="treegrid-caption" {...play('Caption')}>
          Project files
        </Treegrid.Caption>
        <Treegrid.Header {...play('Header')}>
          <Treegrid.Row {...play('Row')}>
            <Treegrid.ColumnHeader className="treegrid-head" {...play('ColumnHeader')}>
              <span className="treegrid-name">
                <Treegrid.SelectAllCheckbox
                  className="treegrid-checkbox"
                  {...play('SelectAllCheckbox')}
                >
                  <Treegrid.CheckboxIndicator
                    className="treegrid-check"
                    {...play('CheckboxIndicator')}
                  >
                    <Check />
                  </Treegrid.CheckboxIndicator>
                </Treegrid.SelectAllCheckbox>
                Name
              </span>
            </Treegrid.ColumnHeader>
            <Treegrid.ColumnHeader
              className="treegrid-head treegrid-number"
              {...play('ColumnHeader')}
            >
              Size
            </Treegrid.ColumnHeader>
            <Treegrid.ColumnHeader className="treegrid-head" {...play('ColumnHeader')}>
              Modified
            </Treegrid.ColumnHeader>
          </Treegrid.Row>
        </Treegrid.Header>
        <Treegrid.Body {...play('Body')}>
          {(row: { value: string }) => {
            const file = entries[row.value]
            return (
              <Treegrid.Row row={row as never} className="treegrid-row" {...play('Row')}>
                <Treegrid.RowHeader className="treegrid-cell" {...play('RowHeader')}>
                  <span className="treegrid-name">
                    <Treegrid.RowToggle
                      keepMounted
                      className="treegrid-toggle"
                      {...play('RowToggle')}
                    >
                      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                        <path d="M6 4l4 4-4 4" />
                      </svg>
                    </Treegrid.RowToggle>
                    <Treegrid.RowCheckbox className="treegrid-checkbox" {...play('RowCheckbox')}>
                      <Treegrid.CheckboxIndicator
                        className="treegrid-check"
                        {...play('CheckboxIndicator')}
                      >
                        <Check />
                      </Treegrid.CheckboxIndicator>
                    </Treegrid.RowCheckbox>
                    {file.name}
                  </span>
                </Treegrid.RowHeader>
                <Treegrid.Cell className="treegrid-cell treegrid-number" {...play('Cell')}>
                  {file.size}
                </Treegrid.Cell>
                <Treegrid.Cell className="treegrid-cell" {...play('Cell')}>
                  {file.modified}
                </Treegrid.Cell>
              </Treegrid.Row>
            )
          }}
        </Treegrid.Body>
      </Treegrid.Root>
      <p className="muted">Selected: {value.join(', ') || 'none'}</p>
    </div>
  )
}
