import { Component } from '@angular/core'
import {
  TreeSelect,
  TreeSelectEmpty,
  TreeSelectGroup,
  TreeSelectInput,
  TreeSelectItem,
  TreeSelectItemContent,
  TreeSelectItemText,
  TreeSelectItemToggle,
  TreeSelectPopup,
  TreeSelectPortal,
  TreeSelectPositioner,
  TreeSelectTree,
  TreeSelectTrigger,
  TreeSelectValue,
} from '@hamur/ui/angular/tree-select/tree-select'

const labels: Record<string, string> = {
  documents: 'Documents',
  work: 'Work',
  reports: 'Reports',
  slides: 'Slides',
  personal: 'Personal',
  pictures: 'Pictures',
  music: 'Music',
}
const children: Record<string, string[]> = {
  documents: ['work', 'personal'],
  work: ['reports', 'slides'],
}

// shadcn has no Tree Select; the content follows the headless Tree Select's demo.
@Component({
  selector: 'ui-tree-select-demo',
  imports: [
    TreeSelect,
    TreeSelectEmpty,
    TreeSelectGroup,
    TreeSelectInput,
    TreeSelectItem,
    TreeSelectItemContent,
    TreeSelectItemText,
    TreeSelectItemToggle,
    TreeSelectPopup,
    TreeSelectPortal,
    TreeSelectPositioner,
    TreeSelectTree,
    TreeSelectTrigger,
    TreeSelectValue,
  ],
  template: `
    <ng-container
      uiTreeSelect
      [items]="roots"
      [getItemChildren]="getItemChildren"
      [itemToStringLabel]="itemToStringLabel"
      defaultValue="reports"
    >
      <button uiTreeSelectTrigger aria-label="Folder" class="w-56">
        <span uiTreeSelectValue placeholder="Choose a folder"></span>
      </button>
      <ng-template uiTreeSelectPortal>
        <div uiTreeSelectPositioner>
          <div uiTreeSelectPopup>
            <input uiTreeSelectInput placeholder="Search folders" aria-label="Search folders" />
            <div uiTreeSelectTree aria-label="Folders">
              @for (root of roots; track root) {
                <div uiTreeSelectItem [value]="root">
                  <div uiTreeSelectItemContent>
                    <span uiTreeSelectItemToggle keepMounted></span>
                    <span uiTreeSelectItemText>{{ labels[root] }}</span>
                  </div>
                  @if (children[root]) {
                    <div uiTreeSelectGroup>
                      @for (child of children[root]; track child) {
                        <div uiTreeSelectItem [value]="child">
                          <div uiTreeSelectItemContent>
                            <span uiTreeSelectItemToggle keepMounted></span>
                            <span uiTreeSelectItemText>{{ labels[child] }}</span>
                          </div>
                          @if (children[child]) {
                            <div uiTreeSelectGroup>
                              @for (leaf of children[child]; track leaf) {
                                <div uiTreeSelectItem [value]="leaf">
                                  <div uiTreeSelectItemContent>
                                    <span uiTreeSelectItemToggle keepMounted></span>
                                    <span uiTreeSelectItemText>{{ labels[leaf] }}</span>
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
            <div uiTreeSelectEmpty>No folders found.</div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly labels = labels
  readonly children = children
  readonly roots = ['documents', 'pictures', 'music']
  readonly getItemChildren = (value: string) => children[value]
  readonly itemToStringLabel = (value: string) => labels[value]
}
