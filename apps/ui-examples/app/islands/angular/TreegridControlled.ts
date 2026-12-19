import { Component, signal } from '@angular/core'
import { Treegrid } from '@hamur/ui-angular/treegrid'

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

@Component({
  selector: 'treegrid-controlled-example',
  imports: [Treegrid],
  template: `
    <div class="stack">
      <div class="row">
        <button type="button" class="button" (click)="expanded.set(folders)">Expand all</button>
        <button type="button" class="button" (click)="expanded.set([])">Collapse all</button>
      </div>
      <table
        hamurTreegridRoot
        #grid="hamurTreegridRoot"
        class="treegrid"
        [items]="top"
        [getItemChildren]="getItemChildren"
        [itemToStringLabel]="itemToStringLabel"
        [expanded]="expanded()"
        (expandedChange)="expanded.set([...$event.value])"
      >
        <caption hamurTreegridCaption class="treegrid-caption">
          Source files
        </caption>
        <thead hamurTreegridHeader>
          <tr hamurTreegridRow>
            <th hamurTreegridColumnHeader class="treegrid-head">Name</th>
            <th hamurTreegridColumnHeader class="treegrid-head treegrid-number">Size</th>
            <th hamurTreegridColumnHeader class="treegrid-head">Modified</th>
          </tr>
        </thead>
        <tbody hamurTreegridBody>
          @for (row of grid.rows(); track row.value) {
            <tr hamurTreegridRow [row]="row" class="treegrid-row">
              <th hamurTreegridRowHeader class="treegrid-cell">
                <span class="treegrid-name">
                  <span hamurTreegridRowToggle keepMounted class="treegrid-toggle">
                    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                      <path d="M6 4l4 4-4 4" />
                    </svg>
                  </span>
                  {{ entries[row.value].name }}
                </span>
              </th>
              <td hamurTreegridCell class="treegrid-cell treegrid-number">
                {{ entries[row.value].size }}
              </td>
              <td hamurTreegridCell class="treegrid-cell">{{ entries[row.value].modified }}</td>
            </tr>
          }
        </tbody>
      </table>
      <p class="muted">Open folders: {{ expanded().length }} of {{ folders.length }}</p>
    </div>
  `,
})
export default class Example {
  readonly entries = entries
  readonly top = top
  readonly folders = folders
  readonly expanded = signal<string[]>(['app'])
  readonly getItemChildren = getItemChildren
  readonly itemToStringLabel = itemToStringLabel
}
