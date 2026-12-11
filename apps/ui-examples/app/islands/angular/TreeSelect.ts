import { Component } from '@angular/core'
import { TreeSelect } from '@hamur/ui-angular/tree-select'

interface Node {
  value: string
  label: string
  children?: Node[]
}

const folders: Node[] = [
  {
    value: 'documents',
    label: 'Documents',
    children: [
      {
        value: 'work',
        label: 'Work',
        children: [
          { value: 'reports', label: 'Reports' },
          { value: 'slides', label: 'Slides' },
        ],
      },
      { value: 'personal', label: 'Personal' },
    ],
  },
  { value: 'pictures', label: 'Pictures' },
  { value: 'music', label: 'Music' },
]
const all = (nodes: Node[]): Node[] => nodes.flatMap((node) => [node, ...all(node.children ?? [])])
const byValue = new Map(all(folders).map((node) => [node.value, node]))

@Component({
  selector: 'tree-select-example',
  imports: [TreeSelect],
  template: `
    <!-- The whole tree as data, so the trigger can name the value while the popup is closed. -->
    <ng-container
      hamurTreeSelectRoot
      [items]="roots"
      [getItemChildren]="getItemChildren"
      [itemToStringLabel]="itemToStringLabel"
      [defaultExpanded]="['documents']"
    >
      <div class="field">
        <div id="tree-select-label" class="select-label">Folder</div>
        <button hamurTreeSelectTrigger class="select" aria-labelledby="tree-select-label">
          <span hamurTreeSelectValue class="select-value" placeholder="Choose a folder"></span>
          <span hamurTreeSelectIcon class="select-icon"></span>
        </button>
      </div>
      <ng-template hamurTreeSelectPortal>
        <div hamurTreeSelectPositioner class="select-positioner" [sideOffset]="6">
          <div hamurTreeSelectPopup class="select-popup tree-select-popup">
            <div hamurTreeSelectTree class="tree tree-select-tree" aria-label="Folders">
              @for (node of folders; track node.value) {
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
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly folders = folders
  readonly roots = folders.map((node) => node.value)
  readonly getItemChildren = (value: string) =>
    byValue.get(value)?.children?.map((node) => node.value)
  readonly itemToStringLabel = (value: string) => byValue.get(value)?.label ?? value
}
