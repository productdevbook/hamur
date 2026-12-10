import { Component } from '@angular/core'
import {
  Tree,
  TreeGroup,
  TreeItem,
  TreeItemContent,
  TreeItemText,
  TreeItemToggle,
} from '@hamur/ui/angular/tree/tree'

interface Node {
  value: string
  label: string
  children?: Node[]
}

// shadcn has no Tree; the content follows the headless Tree's demo.
@Component({
  selector: 'ui-tree-demo',
  imports: [Tree, TreeGroup, TreeItem, TreeItemContent, TreeItemText, TreeItemToggle],
  template: `
    <div
      uiTree
      aria-label="Files"
      [defaultExpanded]="['src', 'components']"
      defaultValue="index"
      class="w-64"
    >
      @for (node of files; track node.value) {
        <div uiTreeItem [value]="node.value">
          <div uiTreeItemContent>
            <span uiTreeItemToggle keepMounted></span>
            <span uiTreeItemText>{{ node.label }}</span>
          </div>
          @if (node.children) {
            <div uiTreeGroup>
              @for (child of node.children; track child.value) {
                <div uiTreeItem [value]="child.value">
                  <div uiTreeItemContent>
                    <span uiTreeItemToggle keepMounted></span>
                    <span uiTreeItemText>{{ child.label }}</span>
                  </div>
                  @if (child.children) {
                    <div uiTreeGroup>
                      @for (leaf of child.children; track leaf.value) {
                        <div uiTreeItem [value]="leaf.value">
                          <div uiTreeItemContent>
                            <span uiTreeItemToggle keepMounted></span>
                            <span uiTreeItemText>{{ leaf.label }}</span>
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
            { value: 'button', label: 'button.tsx' },
            { value: 'dialog', label: 'dialog.tsx' },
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
