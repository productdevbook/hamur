import { Component } from '@angular/core'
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
} from '@hamur/ui/angular/treegrid/treegrid'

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
@Component({
  selector: 'ui-treegrid-demo',
  imports: [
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
  ],
  template: `
    <div class="w-full max-w-xl overflow-x-auto">
      <table
        uiTreegrid
        #grid="uiTreegrid"
        [items]="top"
        [getItemChildren]="getItemChildren"
        [itemToStringLabel]="itemToStringLabel"
        [defaultExpanded]="['src', 'components']"
        [defaultValue]="['button']"
        selectable
        multiple
        cascade
      >
        <caption uiTreegridCaption>
          Project files
        </caption>
        <thead uiTreegridHeader>
          <tr uiTreegridRow>
            <th uiTreegridColumnHeader>
              <span class="inline-flex items-center gap-1.5">
                <span uiTreegridSelectAllCheckbox></span>
                Name
              </span>
            </th>
            <th uiTreegridColumnHeader class="text-end">Size</th>
            <th uiTreegridColumnHeader>Modified</th>
          </tr>
        </thead>
        <tbody uiTreegridBody>
          @for (row of grid.rows(); track row.value) {
            <tr uiTreegridRow [row]="row">
              <th uiTreegridRowHeader>
                <span class="inline-flex items-center gap-1.5">
                  <span uiTreegridRowToggle keepMounted></span>
                  <span uiTreegridRowCheckbox></span>
                  {{ entries[row.value].name }}
                </span>
              </th>
              <td uiTreegridCell class="text-end tabular-nums">{{ entries[row.value].size }}</td>
              <td uiTreegridCell>{{ entries[row.value].modified }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export default class Example {
  readonly entries = entries
  readonly top = top
  readonly getItemChildren = (item: string) => entries[item].children
  readonly itemToStringLabel = (item: string) => entries[item].name
}
