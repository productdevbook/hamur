import {
  Treegrid,
  TreegridBody,
  TreegridCaption,
  TreegridCell,
  TreegridColumnHeader,
  TreegridHeader,
  TreegridRow,
  TreegridRowCheckbox,
  TreegridRowHeader,
  TreegridRowToggle,
  TreegridSelectAllCheckbox,
} from '@hamur/ui/react/treegrid'

interface Entry {
  name: string
  size: string
  modified: string
  children?: string[]
}

const entries: Record<string, Entry> = {
  src: { name: 'src', size: '--', modified: 'Nov 28', children: ['components', 'index'] },
  components: {
    name: 'components',
    size: '--',
    modified: 'Nov 24',
    children: ['button', 'dialog'],
  },
  button: { name: 'button.tsx', size: '4.2 KB', modified: 'Nov 24' },
  dialog: { name: 'dialog.tsx', size: '9.8 KB', modified: 'Nov 21' },
  index: { name: 'index.ts', size: '1.1 KB', modified: 'Nov 28' },
  public: { name: 'public', size: '--', modified: 'Nov 12', children: ['favicon'] },
  favicon: { name: 'favicon.svg', size: '1.9 KB', modified: 'Nov 12' },
  package: { name: 'package.json', size: '1.4 KB', modified: 'Nov 27' },
  readme: { name: 'README.md', size: '3.6 KB', modified: 'Nov 2' },
}

const top = ['src', 'public', 'package', 'readme']

// No shadcn Treegrid; the content follows the headless Treegrid's demo.
export default function TreegridDemo() {
  return (
    <div className="w-full max-w-xl overflow-x-auto">
      <Treegrid
        items={top}
        getItemChildren={(item: string) => entries[item].children}
        itemToStringLabel={(item: string) => entries[item].name}
        defaultExpanded={['src', 'components']}
        defaultValue={['button']}
        selectable
        multiple
        cascade
      >
        <TreegridCaption>Project files</TreegridCaption>
        <TreegridHeader>
          <TreegridRow>
            <TreegridColumnHeader>
              <span className="inline-flex items-center gap-1.5">
                <TreegridSelectAllCheckbox />
                Name
              </span>
            </TreegridColumnHeader>
            <TreegridColumnHeader className="text-end">Size</TreegridColumnHeader>
            <TreegridColumnHeader>Modified</TreegridColumnHeader>
          </TreegridRow>
        </TreegridHeader>
        <TreegridBody>
          {(row) => {
            const file = entries[row.value as string]
            return (
              <TreegridRow row={row}>
                <TreegridRowHeader>
                  <span className="inline-flex items-center gap-1.5">
                    <TreegridRowToggle keepMounted />
                    <TreegridRowCheckbox />
                    {file.name}
                  </span>
                </TreegridRowHeader>
                <TreegridCell className="text-end tabular-nums">{file.size}</TreegridCell>
                <TreegridCell>{file.modified}</TreegridCell>
              </TreegridRow>
            )
          }}
        </TreegridBody>
      </Treegrid>
    </div>
  )
}
