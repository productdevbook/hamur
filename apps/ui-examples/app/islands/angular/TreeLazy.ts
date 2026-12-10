import { Component, signal } from '@angular/core'
import { Tree } from '@hamur/ui-angular/tree'

interface File {
  value: string
  label: string
}

// What the server holds: Drafts is empty, so it turns into a leaf once loaded.
const server: Record<string, File[]> = {
  reports: [
    { value: 'q1', label: 'Q1 2026.pdf' },
    { value: 'q2', label: 'Q2 2026.pdf' },
  ],
  invoices: [{ value: 'inv-104', label: 'Invoice 104.pdf' }],
  drafts: [],
}

function fetchChildren(value: string, abort: AbortSignal) {
  return new Promise<File[]>((resolve, reject) => {
    const timer = setTimeout(() => resolve(server[value]), 600)
    abort.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(abort.reason)
    })
  })
}

@Component({
  selector: 'tree-lazy-example',
  imports: [Tree],
  template: `
    <div hamurTreeRoot class="tree" aria-label="Documents" [loadChildren]="loadChildren">
      @for (folder of folders; track folder.value) {
        <div hamurTreeItem [value]="folder.value" expandable class="tree-item">
          <div hamurTreeItemContent class="tree-row">
            <span hamurTreeItemToggle keepMounted class="tree-toggle">
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                <path d="M6 4l4 4-4 4" />
              </svg>
            </span>
            <span hamurTreeItemText class="tree-text">{{ folder.label }}</span>
          </div>
          @if (loaded()[folder.value]?.length) {
            <div hamurTreeGroup class="tree-group">
              @for (file of loaded()[folder.value]; track file.value) {
                <div hamurTreeItem [value]="file.value" class="tree-item">
                  <div hamurTreeItemContent class="tree-row">
                    <span hamurTreeItemToggle keepMounted class="tree-toggle"></span>
                    <span hamurTreeItemText class="tree-text">{{ file.label }}</span>
                  </div>
                </div>
              }
            </div>
          }
        </div>
      }
    </div>
  `,
})
export default class Example {
  folders = [
    { value: 'reports', label: 'Reports' },
    { value: 'invoices', label: 'Invoices' },
    { value: 'drafts', label: 'Drafts' },
  ]
  loaded = signal<Record<string, File[]>>({})
  loadChildren = async (value: string, options: { signal: AbortSignal }) => {
    const children = await fetchChildren(value, options.signal)
    this.loaded.update((previous) => ({ ...previous, [value]: children }))
    return children.map((child) => child.value)
  }
}
