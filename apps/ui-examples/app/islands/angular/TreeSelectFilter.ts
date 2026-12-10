import { Component } from '@angular/core'
import { TreeSelect } from '@hamur/ui-angular/tree-select'

interface Node {
  value: string
  label: string
  children?: Node[]
}

const places: Node[] = [
  {
    value: 'europe',
    label: 'Europe',
    children: [
      {
        value: 'france',
        label: 'France',
        children: [
          { value: 'paris', label: 'Paris' },
          { value: 'lyon', label: 'Lyon' },
        ],
      },
      {
        value: 'germany',
        label: 'Germany',
        children: [
          { value: 'berlin', label: 'Berlin' },
          { value: 'munich', label: 'Munich' },
        ],
      },
    ],
  },
  {
    value: 'asia',
    label: 'Asia',
    children: [
      {
        value: 'japan',
        label: 'Japan',
        children: [
          { value: 'tokyo', label: 'Tokyo' },
          { value: 'osaka', label: 'Osaka' },
        ],
      },
    ],
  },
]
const all = (nodes: Node[]): Node[] => nodes.flatMap((node) => [node, ...all(node.children ?? [])])
const byValue = new Map(all(places).map((node) => [node.value, node]))

@Component({
  selector: 'tree-select-filter-example',
  imports: [TreeSelect],
  template: `
    <!-- Typing keeps the matching rows and their ancestors, and opens the branches that hold a match. -->
    <ng-container
      hamurTreeSelectRoot
      [items]="roots"
      [getItemChildren]="getItemChildren"
      [itemToStringLabel]="itemToStringLabel"
    >
      <div class="field">
        <div id="tree-select-filter-label" class="select-label">City</div>
        <button hamurTreeSelectTrigger class="select" aria-labelledby="tree-select-filter-label">
          <span hamurTreeSelectValue class="select-value" placeholder="Choose a city"></span>
          <span hamurTreeSelectIcon class="select-icon"></span>
        </button>
      </div>
      <ng-template hamurTreeSelectPortal>
        <div hamurTreeSelectPositioner class="select-positioner" [sideOffset]="6">
          <div hamurTreeSelectPopup class="select-popup tree-select-popup">
            <input
              hamurTreeSelectInput
              class="input tree-select-input"
              placeholder="Search places"
              aria-label="Search places"
            />
            <div hamurTreeSelectTree class="tree tree-select-tree" aria-label="Places">
              @for (node of places; track node.value) {
                <div hamurTreeSelectItem [value]="node.value" class="tree-item">
                  <div hamurTreeSelectItemContent class="tree-row">
                    <span hamurTreeSelectItemToggle keepMounted class="tree-toggle">
                      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                        <path d="M6 4l4 4-4 4" />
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
                              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                                <path d="M6 4l4 4-4 4" />
                              </svg>
                            </span>
                            <span hamurTreeSelectItemText class="tree-text">{{ child.label }}</span>
                          </div>
                          @if (child.children) {
                            <div hamurTreeSelectGroup class="tree-group">
                              @for (leaf of child.children; track leaf.value) {
                                <div hamurTreeSelectItem [value]="leaf.value" class="tree-item">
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
                                    <span hamurTreeSelectItemText class="tree-text">{{
                                      leaf.label
                                    }}</span>
                                  </div>
                                </div>
                              }
                            </div>
                          }
                        </div>
                      }
                    </div>
                  }
                </div>
              }
            </div>
            <div hamurTreeSelectEmpty class="tree-select-empty">No places found</div>
            <div hamurTreeSelectStatus class="tree-select-status"></div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly places = places
  readonly roots = places.map((node) => node.value)
  readonly getItemChildren = (value: string) =>
    byValue.get(value)?.children?.map((node) => node.value)
  readonly itemToStringLabel = (value: string) => byValue.get(value)?.label ?? value
}
