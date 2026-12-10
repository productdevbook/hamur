import { Component, computed, signal } from '@angular/core'
import { Cascader } from '@hamur/ui-angular/cascader'

const labels: Record<string, string> = {
  europe: 'Europe',
  france: 'France',
  paris: 'Paris',
  lyon: 'Lyon',
  germany: 'Germany',
  berlin: 'Berlin',
  asia: 'Asia',
  japan: 'Japan',
  tokyo: 'Tokyo',
  osaka: 'Osaka',
  antarctica: 'Antarctica',
}
// What the server would answer; the columns ask for a parent's children when it is highlighted.
const server: Record<string, string[]> = {
  europe: ['france', 'germany'],
  france: ['paris', 'lyon'],
  germany: ['berlin'],
  asia: ['japan'],
  japan: ['tokyo', 'osaka'],
}
const roots = ['europe', 'asia', 'antarctica']

function fetchChildren(value: string, abortSignal: AbortSignal) {
  return new Promise<string[]>((resolve, reject) => {
    const timer = setTimeout(() => resolve(server[value]), 600)
    abortSignal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(abortSignal.reason)
    })
  })
}

@Component({
  selector: 'cascader-lazy-example',
  imports: [Cascader],
  template: `
    <!-- No Trigger and no Popup: the columns are the control. null marks children not loaded yet. -->
    <!-- One element inside the Root, so the status region it adds after the columns is in it. -->
    <ng-container
      hamurCascaderRoot
      [items]="roots"
      [getItemChildren]="getItemChildren()"
      [itemToStringLabel]="itemToStringLabel"
      [loadChildren]="loadChildren"
      [value]="value()"
      (valueChange)="value.set($event.value)"
    >
      <div class="stack">
        <div hamurCascaderLabel class="select-label">Office</div>
        <div hamurCascaderColumns #columns="hamurCascaderColumns" class="cascader-columns inline">
          @for (column of columns.columns(); track column.level) {
            <div hamurCascaderColumn [column]="column" class="cascader-column">
              @for (item of column.items; track item) {
                <div hamurCascaderItem [value]="item" class="cascader-item">
                  <span hamurCascaderItemText class="cascader-item-text"></span>
                  <span hamurCascaderItemIndicator class="cascader-item-indicator">
                    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                      <path d="M3 8.5l3 3 7-7" />
                    </svg>
                  </span>
                  <span hamurCascaderItemIcon class="cascader-item-icon">
                    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                      <path d="M6 4l4 4-4 4" />
                    </svg>
                  </span>
                </div>
              }
            </div>
          }
        </div>
        <p class="muted">Office: {{ value() === null ? '(none)' : labels[value()!] }}</p>
      </div>
    </ng-container>
  `,
})
export default class Example {
  readonly roots = roots
  readonly labels = labels
  readonly loaded = signal<Record<string, string[]>>({})
  readonly value = signal<string | null>(null)
  // A new function when a load lands: the Root rebuilds its model when getItemChildren changes.
  readonly getItemChildren = computed(() => {
    const current = this.loaded()
    return (item: string) => current[item] ?? (server[item] ? null : undefined)
  })
  readonly itemToStringLabel = (item: string) => labels[item]
  readonly loadChildren = async (item: string, options: { signal: AbortSignal }) => {
    const items = await fetchChildren(item, options.signal)
    this.loaded.update((previous) => ({ ...previous, [item]: items }))
    return items
  }
}
