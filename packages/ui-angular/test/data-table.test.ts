import { Component } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { ContextMenu } from '../src/context-menu'
import { DataTable } from '../src/data-table'
import { fireEvent, flush, render, screen, waitFor } from './helpers'

describe('DataTable smoke', () => {
  it('sorts, navigates cells and selects rows from a template', async () => {
    const onSortChange = vi.fn()
    const onValueChange = vi.fn()
    @Component({
      imports: [DataTable],
      template: `<table
        hamurDataTableRoot
        grid
        selectable
        multiple
        (sortChange)="onSortChange($event)"
        (valueChange)="onValueChange($event)"
      >
        <caption hamurDataTableCaption>
          Members
        </caption>
        <thead hamurDataTableHeader>
          <tr hamurDataTableRow>
            <th hamurDataTableColumnHeader>
              <span hamurDataTableSelectAllCheckbox data-testid="check-all"></span>
            </th>
            <th hamurDataTableColumnHeader column="name">
              <button hamurDataTableSortTrigger>
                Name<span hamurDataTableSortIndicator></span>
              </button>
            </th>
            <th hamurDataTableColumnHeader column="role">Role</th>
          </tr>
        </thead>
        <tbody hamurDataTableBody>
          @for (member of members; track member.id) {
            <tr hamurDataTableRow [value]="member.id">
              <td hamurDataTableCell>
                <span hamurDataTableRowCheckbox [attr.data-testid]="'check-' + member.id"></span>
              </td>
              <th hamurDataTableRowHeader>{{ member.name }}</th>
              <td hamurDataTableCell [attr.data-testid]="'role-' + member.id">{{ member.role }}</td>
            </tr>
          }
          <tr hamurDataTableEmpty>
            <td hamurDataTableCell colspan="3">No members</td>
          </tr>
        </tbody>
      </table>`,
    })
    class Host {
      onSortChange = onSortChange
      onValueChange = onValueChange
      members = [
        { id: 'ada', name: 'Ada Lovelace', role: 'Admin' },
        { id: 'grace', name: 'Grace Hopper', role: 'Editor' },
      ]
    }
    const { user } = await render(Host)
    const table = screen.getByRole('grid', { name: 'Members' })
    expect(table.nextElementSibling).toHaveAttribute('role', 'status')
    expect(screen.queryByText('No members')).toBe(null)
    expect(screen.getByRole('checkbox', { name: 'Select Ada Lovelace' })).toBe(
      screen.getByTestId('check-ada'),
    )

    await user.click(screen.getByRole('button', { name: 'Name' }))
    await flush()
    expect(onSortChange.mock.calls[0][0].value).toEqual({ column: 'name', direction: 'ascending' })
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute(
      'aria-sort',
      'ascending',
    )

    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('rowheader', { name: 'Ada Lovelace' })).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByTestId('check-ada')).toHaveFocus()
    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect(screen.getByTestId('role-ada')).toHaveFocus()
    await user.keyboard(' ')
    await flush()
    expect(onValueChange.mock.calls[0][0].value).toEqual(['ada'])
    expect(screen.getByRole('row', { name: 'Ada Lovelace' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByTestId('check-all')).toHaveAttribute('aria-checked', 'mixed')
  })

  // Upstream renders the row as `ContextMenu.Trigger` (`render={<ContextMenu.Trigger render={<tr />} />}`);
  // a directive cannot replace its host, so both directives sit on the row's `tr`.
  it("a row rendered as ContextMenu.Trigger opens its menu on contextmenu, and the menu's arrow keys do not move cells", async () => {
    @Component({
      imports: [DataTable, ContextMenu],
      template: `<table hamurDataTableRoot [attr.aria-label]="label" grid>
        <tbody hamurDataTableBody>
          <ng-container hamurContextMenuRoot>
            <tr hamurDataTableRow hamurContextMenuTrigger value="ada" data-testid="row-ada">
              <th hamurDataTableRowHeader data-testid="cell-ada-name">Ada Lovelace</th>
            </tr>
            <ng-template hamurMenuPortal>
              <div hamurMenuPositioner>
                <div hamurMenuPopup data-testid="context-menu">
                  <div hamurMenuItem>Rename</div>
                  <div hamurMenuItem>Remove</div>
                </div>
              </div>
            </ng-template>
          </ng-container>
          <tr hamurDataTableRow value="grace" data-testid="row-grace">
            <th hamurDataTableRowHeader data-testid="cell-grace-name">Grace Hopper</th>
          </tr>
        </tbody>
      </table>`,
    })
    class Host {
      label = 'Members'
    }
    const { user } = await render(Host)
    const row = screen.getByTestId('row-ada')
    expect(row).toHaveAttribute('role', 'row')
    expect(screen.queryByTestId('context-menu')).toBe(null)
    await user.tab()
    expect(screen.getByTestId('cell-ada-name')).toHaveFocus()
    await fireEvent.contextMenu(row, { clientX: 10, clientY: 10, button: 2 })
    const popup = await screen.findByTestId('context-menu')
    await waitFor(() => {
      expect(popup.contains(document.activeElement)).toBe(true)
    })
    await user.keyboard('{ArrowDown}')
    expect(popup.contains(document.activeElement)).toBe(true)
    expect(screen.getByTestId('cell-grace-name')).not.toHaveFocus()
  })
})
