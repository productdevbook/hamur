// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, it } from 'vitest'
import {
  Treegrid,
  TreegridBody,
  TreegridCaption,
  TreegridCell,
  TreegridColumnHeader,
  TreegridHeader,
  TreegridRow,
  TreegridRowCheckbox,
  TreegridRowHeader,
  TreegridRowToggle,
  TreegridSelectAllCheckbox,
  TreegridSortTrigger,
} from '../../angular/treegrid/treegrid.ts'
import {
  expectCheckboxes,
  expectSort,
  expectToggle,
  expectTreegrid,
  getItemChildren,
  itemToStringLabel,
  items,
  sort,
} from '../treegrid-fixture.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

async function interact(action: () => void) {
  action()
  await flush()
}

@Component({
  imports: [
    Treegrid,
    TreegridBody,
    TreegridCaption,
    TreegridCell,
    TreegridColumnHeader,
    TreegridHeader,
    TreegridRow,
    TreegridRowCheckbox,
    TreegridRowHeader,
    TreegridRowToggle,
    TreegridSelectAllCheckbox,
    TreegridSortTrigger,
  ],
  template: `
    <table
      uiTreegrid
      #grid="uiTreegrid"
      aria-label="Files"
      class="mt-7"
      [items]="items"
      [getItemChildren]="getItemChildren"
      [itemToStringLabel]="itemToStringLabel"
      [defaultExpanded]="['src']"
      [defaultValue]="['app']"
      [defaultSort]="sort"
      selectable
      multiple
      cascade
    >
      <caption uiTreegridCaption>
        Files
      </caption>
      <thead uiTreegridHeader>
        <tr uiTreegridRow>
          <th uiTreegridColumnHeader><span uiTreegridSelectAllCheckbox></span></th>
          <th uiTreegridColumnHeader column="name">
            <button uiTreegridSortTrigger>Name</button>
          </th>
        </tr>
      </thead>
      <tbody uiTreegridBody>
        @for (row of grid.rows(); track row.value) {
          <tr uiTreegridRow [row]="row">
            <th uiTreegridRowHeader>
              <span uiTreegridRowToggle keepMounted></span>
              <span uiTreegridRowCheckbox></span>
            </th>
            <td uiTreegridCell>{{ itemToStringLabel(row.value) }}</td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
class Example {
  readonly items = items
  readonly sort = sort
  readonly getItemChildren = getItemChildren
  readonly itemToStringLabel = itemToStringLabel
}

describe('Treegrid', () => {
  it('renders every part with its classes, the row headers indented by level', async () => {
    await render(Example)
    expectTreegrid('mt-7')
  })

  it('fills a checkbox while checked and shows a dash while some descendants are', async () => {
    await render(Example)
    expectCheckboxes()
  })

  it('names the sort trigger and draws its three arrows keyed on the direction', async () => {
    await render(Example)
    expectSort()
  })

  it('draws the chevron in the toggle, which turns under data-expanded', async () => {
    await render(Example)
    await expectToggle(interact)
  })
})
