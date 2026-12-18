import * as React from 'react'
import { Treegrid } from '@hamur/ui-react/treegrid'
import { play } from './_play'

interface Entry {
  name: string
  size: string
  modified: string
  children?: string[]
}

const entries: Record<string, Entry> = {
  app: { name: 'app', size: '--', modified: 'Dec 2', children: ['routes', 'layout'] },
  routes: { name: 'routes', size: '--', modified: 'Dec 1', children: ['home', 'about'] },
  home: { name: 'home.tsx', size: '3.1 KB', modified: 'Dec 1' },
  about: { name: 'about.tsx', size: '1.8 KB', modified: 'Nov 29' },
  layout: { name: 'layout.tsx', size: '2.4 KB', modified: 'Dec 2' },
  content: { name: 'content', size: '--', modified: 'Nov 30', children: ['intro'] },
  intro: { name: 'intro.md', size: '5.2 KB', modified: 'Nov 30' },
  readme: { name: 'README.md', size: '3.6 KB', modified: 'Nov 2' },
}

const top = ['app', 'content', 'readme']
const folders = ['app', 'routes', 'content']

const getItemChildren = (item: string) => entries[item].children
const itemToStringLabel = (item: string) => entries[item].name

export default function TreegridControlledExample() {
  const [expanded, setExpanded] = React.useState<string[]>(['app'])
  return (
    <div className="stack">
      <div className="row">
        <button type="button" className="button" onClick={() => setExpanded(folders)}>
          Expand all
        </button>
        <button type="button" className="button" onClick={() => setExpanded([])}>
          Collapse all
        </button>
      </div>
      <Treegrid.Root
        className="treegrid"
        items={top}
        getItemChildren={getItemChildren}
        itemToStringLabel={itemToStringLabel}
        expanded={expanded}
        {...play('Root', { onExpandedChange: setExpanded })}
      >
        <Treegrid.Caption className="treegrid-caption" {...play('Caption')}>
          Source files
        </Treegrid.Caption>
        <Treegrid.Header {...play('Header')}>
          <Treegrid.Row {...play('Row')}>
            <Treegrid.ColumnHeader className="treegrid-head" {...play('ColumnHeader')}>
              Name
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
      <p className="muted">
        Open folders: {expanded.length} of {folders.length}
      </p>
    </div>
  )
}
