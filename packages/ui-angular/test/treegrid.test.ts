import { Component } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Treegrid } from '../src/treegrid'
import { flush, render, screen } from './helpers'

describe('Treegrid smoke', () => {
  it('loops over the visible rows, expands a row and moves focus from a template', async () => {
    const onExpandedChange = vi.fn()
    @Component({
      imports: [Treegrid],
      template: `<table
        hamurTreegridRoot
        #grid="hamurTreegridRoot"
        aria-label="Files"
        [items]="items"
        [getItemChildren]="getItemChildren"
        (expandedChange)="onExpandedChange($event)"
      >
        <thead hamurTreegridHeader>
          <tr hamurTreegridRow>
            <th hamurTreegridColumnHeader column="name">Name</th>
            <th hamurTreegridColumnHeader>Size</th>
          </tr>
        </thead>
        <tbody hamurTreegridBody>
          @for (row of grid.rows(); track row.value) {
            <tr hamurTreegridRow [row]="row" [attr.data-testid]="'row-' + row.value">
              <th hamurTreegridRowHeader>
                <span hamurTreegridRowToggle [attr.data-testid]="'toggle-' + row.value"></span>
                {{ row.value }}
              </th>
              <td hamurTreegridCell>1 KB</td>
            </tr>
          }
        </tbody>
      </table>`,
    })
    class Host {
      onExpandedChange = onExpandedChange
      items = ['src', 'readme']
      getItemChildren = (item: string) => (item === 'src' ? ['app'] : undefined)
    }
    const { user } = await render(Host)
    const table = screen.getByRole('treegrid', { name: 'Files' })
    expect(table.nextElementSibling).toHaveAttribute('role', 'status')
    expect(screen.getAllByRole('row').map((row) => row.getAttribute('aria-level'))).toEqual([
      null,
      '1',
      '1',
    ])
    expect(screen.getByTestId('row-src')).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByTestId('row-app')).toBe(null)

    await user.click(screen.getByTestId('toggle-src'))
    await flush()
    expect(onExpandedChange.mock.calls[0][0].value).toEqual(['src'])
    expect(screen.getByTestId('row-src')).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByTestId('row-app')).toHaveAttribute('aria-level', '2')

    screen.getByTestId('row-src').focus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByTestId('row-app')).toHaveFocus()
  })
})
