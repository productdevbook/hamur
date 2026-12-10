import { Component } from '@angular/core'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Cascader } from '../src/cascader'
import { flush, render, screen, waitFor } from './helpers'
import { appMarkup, serverRender } from './ssr/harness'

const NAMES: Record<string, string> = {
  asia: 'Asia',
  japan: 'Japan',
  tokyo: 'Tokyo',
  osaka: 'Osaka',
  kyoto: 'Kyoto',
  korea: 'Korea',
  seoul: 'Seoul',
  busan: 'Busan',
  europe: 'Europe',
  france: 'France',
  paris: 'Paris',
  germany: 'Germany',
  berlin: 'Berlin',
}

const CHILDREN: Record<string, readonly string[]> = {
  asia: ['japan', 'korea'],
  japan: ['tokyo', 'osaka', 'kyoto'],
  korea: ['seoul', 'busan'],
  europe: ['france', 'germany'],
  france: ['paris'],
  germany: ['berlin'],
}

const columnTestId = (column: { results: boolean; parent: unknown }) =>
  column.results ? 'results' : column.parent == null ? 'column-root' : `column-${column.parent}`

const COLUMNS = `
  @for (column of columns.columns(); track testId(column)) {
    <div hamurCascaderColumn [column]="column" [attr.data-testid]="testId(column)">
      @for (item of column.items; track item) {
        <div hamurCascaderItem [value]="item" [attr.data-testid]="'item-' + item">
          <span hamurCascaderItemText></span>
          <span hamurCascaderItemIcon></span>
        </div>
      }
    </div>
  }`

class Data {
  readonly items = ['asia', 'europe']
  readonly getItemChildren = (value: string) => CHILDREN[value]
  readonly itemToStringLabel = (value: string) => NAMES[value] ?? value
  readonly testId = columnTestId
}

const itemsOf = (element: Element) =>
  Array.from(element.querySelectorAll('[role="treeitem"]')).map((item) =>
    item.getAttribute('data-testid')!.replace(/^item-/, ''),
  )

describe('Cascader', () => {
  it('opens the columns from the trigger and shows the chosen path', async () => {
    @Component({
      imports: [Cascader],
      template: `<ng-container
        hamurCascaderRoot
        [items]="items"
        [getItemChildren]="getItemChildren"
        [itemToStringLabel]="itemToStringLabel"
      >
        <div hamurCascaderLabel>Location</div>
        <button hamurCascaderTrigger data-testid="trigger">
          <span hamurCascaderValue placeholder="Choose a city" data-testid="value"></span>
        </button>
        <ng-template hamurCascaderPortal>
          <div hamurCascaderPositioner>
            <div hamurCascaderPopup>
              <div hamurCascaderColumns #columns="hamurCascaderColumns">${COLUMNS}</div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host extends Data {}
    await render(Host)
    const user = userEvent.setup()
    const trigger = screen.getByRole('combobox', { name: /Location/ })
    expect(trigger).toHaveAttribute('aria-haspopup', 'tree')
    expect(screen.getByTestId('value').textContent).toBe('Choose a city')

    await user.click(trigger)
    await waitFor(() => {
      expect(screen.getByTestId('item-asia')).toHaveFocus()
    })
    await user.keyboard('{ArrowRight}{ArrowRight}{Enter}')
    await flush()
    expect(screen.getByTestId('value').textContent).toBe('Asia / Japan / Tokyo')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  // The neutral suite's "order of updates" test, on a template: its `@for` renders the next
  // column in the change detection that moves the highlight, before focus moves.
  it('expands the next parent with its column rendered at the moment it receives focus', async () => {
    @Component({
      imports: [Cascader],
      template: `<ng-container
        hamurCascaderRoot
        [items]="items"
        [getItemChildren]="getItemChildren"
        [itemToStringLabel]="itemToStringLabel"
      >
        <button hamurCascaderTrigger aria-label="Location" data-testid="trigger"></button>
        <ng-template hamurCascaderPortal>
          <div hamurCascaderPositioner>
            <div hamurCascaderPopup>
              <div hamurCascaderColumns #columns="hamurCascaderColumns">${COLUMNS}</div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host extends Data {}
    await render(Host)
    const user = userEvent.setup()
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => {
      expect(screen.getByTestId('item-asia')).toHaveFocus()
    })
    await user.keyboard('{ArrowRight}')
    await flush()
    expect(screen.getByTestId('item-japan')).toHaveFocus()
    expect(screen.getByTestId('item-japan')).toHaveAttribute('aria-expanded', 'true')

    const korea = screen.getByTestId('item-korea')
    const seen: Array<{ expanded: string | null; owned: string[] | null }> = []
    korea.addEventListener('focus', () => {
      const owned = document.getElementById(korea.getAttribute('aria-owns') ?? '')
      seen.push({ expanded: korea.getAttribute('aria-expanded'), owned: owned && itemsOf(owned) })
    })
    await user.keyboard('{ArrowDown}')
    await flush()
    expect(korea).toHaveFocus()
    expect(seen).toEqual([{ expanded: 'true', owned: ['seoul', 'busan'] }])
    expect(screen.getByTestId('item-japan')).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByTestId('column-japan')).toBe(null)
  })

  // The neutral suite's "renders the open path of defaultValue in an inline column view on the
  // server": its function child renders before the Root's inputs are bound, and a server render
  // runs none of its effects, so only a template shows what the server renders.
  it('renders the open path of defaultValue in an inline column view on the server', async () => {
    @Component({
      selector: 'app-root',
      imports: [Cascader],
      template: `<ng-container
        hamurCascaderRoot
        defaultValue="tokyo"
        [items]="items"
        [getItemChildren]="getItemChildren"
        [itemToStringLabel]="itemToStringLabel"
      >
        <div hamurCascaderColumns aria-label="Location" #columns="hamurCascaderColumns">
          ${COLUMNS}
        </div>
      </ng-container>`,
    })
    class Host extends Data {}
    const { html, messages } = await serverRender(Host)
    expect(messages).toEqual([])
    const container = document.createElement('div')
    container.innerHTML = appMarkup(html)
    const tree = container.querySelector('[role="tree"]')!
    expect(Array.from(tree.children).map((element) => element.getAttribute('data-testid'))).toEqual(
      ['column-root', 'column-asia', 'column-japan'],
    )
    expect(container.querySelector('[data-testid="item-tokyo"]')).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })
})
