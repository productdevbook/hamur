import { Component, computed, signal } from '@angular/core'
import { Treegrid } from '@hamur/ui-angular/treegrid'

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

function fetchChildren(item: string, abort: AbortSignal) {
  return new Promise<string[]>((resolve, reject) => {
    const timer = setTimeout(() => resolve(server[item]), 600)
    abort.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(abort.reason)
    })
  })
}

@Component({
  selector: 'treegrid-example',
  imports: [Treegrid],
  template: `
    <div class="stack">
      <table
        hamurTreegridRoot
        #grid="hamurTreegridRoot"
        class="treegrid"
        [items]="top"
        [getItemChildren]="getItemChildren()"
        [itemToStringLabel]="itemToStringLabel"
        [loadChildren]="loadChildren"
        [defaultExpanded]="['src', 'components']"
        selectable
        multiple
        cascade
        [value]="value()"
        (valueChange)="value.set($event.value)"
      >
        <caption hamurTreegridCaption class="treegrid-caption">
          Project files
        </caption>
        <thead hamurTreegridHeader>
          <tr hamurTreegridRow>
            <th hamurTreegridColumnHeader class="treegrid-head">
              <span class="treegrid-name">
                <span hamurTreegridSelectAllCheckbox class="treegrid-checkbox">
                  <span hamurTreegridCheckboxIndicator class="treegrid-check">
                    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                      <path class="treegrid-check-mark" d="M3 8.5l3.5 3.5 6.5-8" />
                      <path class="treegrid-check-dash" d="M4 8h8" />
                    </svg>
                  </span>
                </span>
                Name
              </span>
            </th>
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
                  <span hamurTreegridRowCheckbox class="treegrid-checkbox">
                    <span hamurTreegridCheckboxIndicator class="treegrid-check">
                      <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                        <path class="treegrid-check-mark" d="M3 8.5l3.5 3.5 6.5-8" />
                        <path class="treegrid-check-dash" d="M4 8h8" />
                      </svg>
                    </span>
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
      <p class="muted">Selected: {{ value().join(', ') || 'none' }}</p>
    </div>
  `,
})
export default class Example {
  readonly entries = entries
  readonly top = top
  readonly value = signal<string[]>(['button'])
  readonly loaded = signal<Record<string, string[]>>({})
  readonly getItemChildren = computed(() => {
    const current = this.loaded()
    return (item: string) => current[item] ?? entries[item].children
  })
  readonly itemToStringLabel = (item: string) => entries[item].name
  readonly loadChildren = async (item: string, { signal: abort }: { signal: AbortSignal }) => {
    const children = await fetchChildren(item, abort)
    this.loaded.update((previous) => ({ ...previous, [item]: children }))
    return children
  }
}
