// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, it } from 'vitest'
import {
  JsonTreeView,
  JsonTreeViewCount,
  JsonTreeViewGroup,
  JsonTreeViewItem,
  JsonTreeViewItemContent,
  JsonTreeViewItemTemplate,
  JsonTreeViewItemToggle,
  JsonTreeViewKey,
  JsonTreeViewValue,
} from '../../angular/json-tree-view/json-tree-view.ts'
import { expectJsonTreeView, expectToggle, expectTypes, value } from '../json-tree-view-fixture.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

async function interact(action: () => void) {
  action()
  await flush()
}

@Component({
  imports: [
    JsonTreeView,
    JsonTreeViewCount,
    JsonTreeViewGroup,
    JsonTreeViewItem,
    JsonTreeViewItemContent,
    JsonTreeViewItemTemplate,
    JsonTreeViewItemToggle,
    JsonTreeViewKey,
    JsonTreeViewValue,
  ],
  template: `
    <div
      uiJsonTreeView
      aria-label="Profile"
      class="mt-7"
      [value]="value"
      [defaultExpandedDepth]="5"
    >
      <ng-template uiJsonTreeViewItemTemplate let-node>
        <div uiJsonTreeViewItem [node]="node">
          <div uiJsonTreeViewItemContent>
            <span uiJsonTreeViewItemToggle keepMounted></span>
            <bdi uiJsonTreeViewKey></bdi>
            <bdi uiJsonTreeViewValue></bdi>
            <span uiJsonTreeViewCount></span>
          </div>
          <div uiJsonTreeViewGroup></div>
        </div>
      </ng-template>
    </div>
  `,
})
class Example {
  readonly value = value
}

describe('JsonTreeView', () => {
  it('renders every part with its classes, the rows indented by level', async () => {
    await render(Example)
    expectJsonTreeView('mt-7')
  })

  it('gives a key, a value and a count their classes and type attributes', async () => {
    await render(Example)
    expectTypes()
  })

  it('draws the chevron in the toggle, which turns under data-expanded', async () => {
    await render(Example)
    await expectToggle(interact)
  })
})
