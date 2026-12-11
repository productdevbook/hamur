import { Component } from '@angular/core'
import { Tree } from '@hamur/ui-angular/tree'

interface Node {
  value: string
  label: string
  children?: Node[]
}

@Component({
  selector: 'tree-example',
  imports: [Tree],
  template: `
    <!-- Each level written out: a Group sits inside the Item it belongs to. -->
    <div
      hamurTreeRoot
      class="tree"
      aria-label="Files"
      [defaultExpanded]="['src']"
      defaultValue="index"
    >
      @for (node of files; track node.value) {
        <div hamurTreeItem [value]="node.value" class="tree-item">
          <div hamurTreeItemContent class="tree-row">
            <span hamurTreeItemToggle keepMounted class="tree-toggle">
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                <path d="M6 4l4 4-4 4" />
              </svg>
            </span>
            <span hamurTreeItemText class="tree-text">{{ node.label }}</span>
          </div>
          @if (node.children) {
            <div hamurTreeGroup class="tree-group">
              @for (child of node.children; track child.value) {
                <div hamurTreeItem [value]="child.value" class="tree-item">
                  <div hamurTreeItemContent class="tree-row">
                    <span hamurTreeItemToggle keepMounted class="tree-toggle">
                      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                        <path d="M6 4l4 4-4 4" />
                      </svg>
                    </span>
                    <span hamurTreeItemText class="tree-text">{{ child.label }}</span>
                  </div>
                  @if (child.children) {
                    <div hamurTreeGroup class="tree-group">
                      @for (leaf of child.children; track leaf.value) {
                        <div hamurTreeItem [value]="leaf.value" class="tree-item">
                          <div hamurTreeItemContent class="tree-row">
                            <span hamurTreeItemToggle keepMounted class="tree-toggle"></span>
                            <span hamurTreeItemText class="tree-text">{{ leaf.label }}</span>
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
  `,
})
export default class Example {
  files: Node[] = [
    {
      value: 'src',
      label: 'src',
      children: [
        {
          value: 'components',
          label: 'components',
          children: [
            { value: 'button', label: 'Button.tsx' },
            { value: 'dialog', label: 'Dialog.tsx' },
          ],
        },
        { value: 'index', label: 'index.ts' },
      ],
    },
    { value: 'public', label: 'public', children: [{ value: 'favicon', label: 'favicon.svg' }] },
    { value: 'package', label: 'package.json' },
    { value: 'readme', label: 'README.md' },
  ]
}
