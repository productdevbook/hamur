import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { TreeSelect } from '@hamur/ui-angular/tree-select'

interface Node {
  value: string
  label: string
  children?: Node[]
}

const regions: Node[] = [
  {
    value: 'americas',
    label: 'Americas',
    children: [
      { value: 'canada', label: 'Canada' },
      { value: 'mexico', label: 'Mexico' },
    ],
  },
  {
    value: 'emea',
    label: 'EMEA',
    children: [
      { value: 'ireland', label: 'Ireland' },
      { value: 'kenya', label: 'Kenya' },
    ],
  },
  {
    value: 'apac',
    label: 'APAC',
    children: [
      { value: 'australia', label: 'Australia' },
      { value: 'singapore', label: 'Singapore' },
    ],
  },
]
const byValue = new Map(
  regions.flatMap((node) => [node, ...(node.children ?? [])]).map((node) => [node.value, node]),
)

@Component({
  selector: 'tree-select-form-example',
  imports: [Form, Field, TreeSelect],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="regions" class="field">
        <label hamurFieldLabel class="select-label">Regions</label>
        <ng-container
          hamurTreeSelectRoot
          multiple
          cascade
          cascadeValue="leaves"
          required
          [items]="roots"
          [getItemChildren]="getItemChildren"
          [itemToStringLabel]="itemToStringLabel"
          [defaultExpanded]="roots"
        >
          <div class="tree-select-row">
            <button hamurTreeSelectTrigger class="select">
              <span hamurTreeSelectValue class="select-value" placeholder="Choose regions"></span>
              <span hamurTreeSelectIcon class="select-icon"></span>
            </button>
            <button hamurTreeSelectClear class="tree-select-clear" aria-label="Clear regions">
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          </div>
          <ng-template hamurTreeSelectPortal>
            <div hamurTreeSelectPositioner class="select-positioner" [sideOffset]="6">
              <div hamurTreeSelectPopup class="select-popup tree-select-popup">
                <div hamurTreeSelectTree class="tree tree-select-tree" aria-label="Regions">
                  @for (node of regions; track node.value) {
                    <div hamurTreeSelectItem [value]="node.value" class="tree-item">
                      <div hamurTreeSelectItemContent class="tree-row">
                        <span hamurTreeSelectItemToggle keepMounted class="tree-toggle">
                          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                            <path d="M6 4l4 4-4 4" />
                          </svg>
                        </span>
                        <span hamurTreeSelectItemIndicator keepMounted class="tree-check">
                          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                            <path class="tree-check-mark" d="M3 8.5l3 3 7-7" />
                            <path class="tree-check-dash" d="M4 8h8" />
                          </svg>
                        </span>
                        <span hamurTreeSelectItemText class="tree-text">{{ node.label }}</span>
                      </div>
                      @if (node.children) {
                        <div hamurTreeSelectGroup class="tree-group">
                          @for (child of node.children; track child.value) {
                            <div hamurTreeSelectItem [value]="child.value" class="tree-item">
                              <div hamurTreeSelectItemContent class="tree-row">
                                <span hamurTreeSelectItemToggle keepMounted class="tree-toggle">
                                  <svg
                                    viewBox="0 0 16 16"
                                    width="16"
                                    height="16"
                                    aria-hidden="true"
                                  >
                                    <path d="M6 4l4 4-4 4" />
                                  </svg>
                                </span>
                                <span hamurTreeSelectItemIndicator keepMounted class="tree-check">
                                  <svg
                                    viewBox="0 0 16 16"
                                    width="12"
                                    height="12"
                                    aria-hidden="true"
                                  >
                                    <path class="tree-check-mark" d="M3 8.5l3 3 7-7" />
                                    <path class="tree-check-dash" d="M4 8h8" />
                                  </svg>
                                </span>
                                <span hamurTreeSelectItemText class="tree-text">{{
                                  child.label
                                }}</span>
                              </div>
                            </div>
                          }
                        </div>
                      }
                    </div>
                  }
                </div>
              </div>
            </div>
          </ng-template>
        </ng-container>
        <div hamurFieldError class="error"></div>
      </div>
      <button class="button" type="submit">Save</button>
      @if (submitted()) {
        <pre class="output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  readonly regions = regions
  readonly roots = regions.map((node) => node.value)
  readonly getItemChildren = (value: string) =>
    byValue.get(value)?.children?.map((node) => node.value)
  readonly itemToStringLabel = (value: string) => byValue.get(value)?.label ?? value
  submitted = signal('')

  onFormSubmit(event: Event) {
    const form = event.target as HTMLFormElement
    // A multiple tree select submits one entry per value: regions=canada&regions=mexico.
    this.submitted.set([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
  }
}
