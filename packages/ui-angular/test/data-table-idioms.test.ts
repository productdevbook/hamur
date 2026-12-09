import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { DataTable } from '../src/data-table'
import { flush, render, screen } from './helpers'

describe('DataTable idioms', () => {
  it('exposes the parts through exportAs with their state', async () => {
    @Component({
      imports: [DataTable],
      template: `<table
          hamurDataTableRoot
          #r="hamurDataTableRoot"
          aria-label="M"
          grid
          selectable
          multiple
        >
          <thead hamurDataTableHeader>
            <tr hamurDataTableRow>
              <th hamurDataTableColumnHeader #h="hamurDataTableColumnHeader" column="name">
                <button hamurDataTableSortTrigger #t="hamurDataTableSortTrigger">
                  Name<span hamurDataTableSortIndicator></span>
                </button>
              </th>
            </tr>
          </thead>
          <tbody hamurDataTableBody>
            <tr hamurDataTableRow #row="hamurDataTableRow" value="a" data-testid="row">
              <td hamurDataTableCell #c="hamurDataTableCell" data-testid="cell">
                <span hamurDataTableRowCheckbox #rc="hamurDataTableRowCheckbox" data-testid="rc"
                  ><span
                    hamurDataTableCheckboxIndicator
                    #ci="hamurDataTableCheckboxIndicator"
                    keepMounted
                  ></span
                ></span>
              </td>
            </tr>
          </tbody>
        </table>
        <output data-testid="out"
          >{{ r.state().grid }}|{{ r.state().multiple }}|{{ r.state().empty }}|{{
            r.state().sorted
          }}|{{ h.state().sortable }}|{{ row.state().selected }}|{{ rc.state().checked }}|{{
            ci.state().checked
          }}</output
        >`,
    })
    class Host {}
    const { user } = await render(Host)
    expect(screen.getByTestId('out').textContent).toBe(
      'true|true|false|false|true|false|false|false',
    )
    await user.click(screen.getByTestId('rc'))
    expect(screen.getByTestId('out').textContent).toBe('true|true|false|false|true|true|true|true')
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [DataTable],
      template: `<table
          hamurDataTableRoot
          aria-label="M"
          class="a"
          [class.b]="true"
          [style.color]="color()"
          data-extra="x"
          [attr.data-bound]="color()"
          data-testid="root"
        >
          <caption hamurDataTableCaption class="cap" data-extra="cap" data-testid="caption">
            Members
          </caption>
          <thead hamurDataTableHeader class="h1" data-extra="h" data-testid="header">
            <tr hamurDataTableRow class="r1" data-extra="hr">
              <th
                hamurDataTableColumnHeader
                column="n"
                class="ch1"
                data-extra="ch"
                [style.color]="color()"
                data-testid="ch"
              >
                <button hamurDataTableSortTrigger class="st1" data-extra="st" data-testid="st">
                  N<span hamurDataTableSortIndicator class="si1" data-testid="si"></span>
                </button>
              </th>
            </tr>
          </thead>
          <tbody hamurDataTableBody class="b1" data-extra="b" data-testid="body">
            <tr
              hamurDataTableRow
              value="a"
              class="r2"
              [class.r3]="true"
              data-extra="r"
              [attr.data-bound]="color()"
              data-testid="row"
            >
              <th hamurDataTableRowHeader class="rh1" data-extra="rh" data-testid="rh">A</th>
              <td hamurDataTableCell class="c1" data-extra="c" data-testid="cell">1</td>
            </tr>
          </tbody>
          <tfoot hamurDataTableFooter class="f1" data-extra="f" data-testid="footer">
            <tr hamurDataTableRow></tr>
          </tfoot>
        </table>
        <table hamurDataTableRoot aria-label="E">
          <tbody hamurDataTableBody>
            <tr hamurDataTableEmpty class="e1" data-extra="e" data-testid="empty">
              <td hamurDataTableCell colspan="1">none</td>
            </tr>
          </tbody>
        </table>`,
    })
    class Host {
      color = color
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('a', 'b')
    expect(root.style.color).toBe('red')
    expect(root).toHaveAttribute('data-extra', 'x')
    expect(root).toHaveAttribute('data-bound', 'red')
    expect(screen.getByTestId('caption')).toHaveClass('cap')
    expect(screen.getByTestId('caption')).toHaveAttribute('data-extra', 'cap')
    expect(screen.getByTestId('header')).toHaveClass('h1')
    expect(screen.getByTestId('ch')).toHaveClass('ch1')
    expect(screen.getByTestId('st')).toHaveClass('st1')
    expect(screen.getByTestId('si')).toHaveClass('si1')
    expect(screen.getByTestId('body')).toHaveClass('b1')
    expect(screen.getByTestId('row')).toHaveClass('r2', 'r3')
    expect(screen.getByTestId('row')).toHaveAttribute('data-bound', 'red')
    expect(screen.getByTestId('rh')).toHaveClass('rh1')
    expect(screen.getByTestId('rh')).toHaveAttribute('data-extra', 'rh')
    expect(screen.getByTestId('cell')).toHaveClass('c1')
    expect(screen.getByTestId('footer')).toHaveClass('f1')
    expect(screen.getByTestId('empty')).toHaveClass('e1')
    expect(screen.getByTestId('empty')).toHaveAttribute('data-extra', 'e')
    color.set('blue')
    await flush()
    expect(root.style.color).toBe('blue')
    expect(root).toHaveAttribute('data-bound', 'blue')
    expect(screen.getByTestId('ch').style.color).toBe('blue')
    expect(screen.getByTestId('row')).toHaveAttribute('data-bound', 'blue')
  })

  it('takes the function forms of class and style on every part beside the template ones', async () => {
    @Component({
      imports: [DataTable],
      template: `<table
        hamurDataTableRoot
        aria-label="M"
        selectable
        class="own"
        [className]="rootClass"
        [styleFn]="rootStyle"
        data-testid="root"
      >
        <thead hamurDataTableHeader>
          <tr hamurDataTableRow>
            <th hamurDataTableColumnHeader column="n" [className]="headerClass" data-testid="ch">
              <button hamurDataTableSortTrigger [className]="triggerClass" data-testid="st">
                N
              </button>
            </th>
          </tr>
        </thead>
        <tbody hamurDataTableBody>
          <tr
            hamurDataTableRow
            value="a"
            [className]="rowClass"
            [styleFn]="rowStyle"
            data-testid="row"
          >
            <td hamurDataTableCell [className]="cellClass" data-testid="cell">
              <span hamurDataTableRowCheckbox data-testid="rc" [className]="boxClass"></span>
            </td>
          </tr>
        </tbody>
      </table>`,
    })
    class Host {
      rootClass = (state: { selectable: boolean }) => (state.selectable ? 'sel' : 'plain')
      rootStyle = (state: { empty: boolean }) => ({ opacity: state.empty ? '0.5' : '1' })
      headerClass = (state: { sortable: boolean }) => (state.sortable ? 'sortable' : 'plain')
      triggerClass = (state: { sortDirection: string | null }) => `dir-${state.sortDirection}`
      rowClass = (state: { selected: boolean }) => (state.selected ? 'on' : 'off')
      rowStyle = (state: { selected: boolean }) => ({ outlineWidth: state.selected ? '2px' : '0' })
      cellClass = (state: { selected: boolean }) => (state.selected ? 'c-on' : 'c-off')
      boxClass = (state: { checked: boolean }) => (state.checked ? 'b-on' : 'b-off')
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('root')).toHaveClass('own', 'sel')
    expect(screen.getByTestId('root')).toHaveStyle({ opacity: '1' })
    expect(screen.getByTestId('ch')).toHaveClass('sortable')
    expect(screen.getByTestId('st')).toHaveClass('dir-null')
    expect(screen.getByTestId('row')).toHaveClass('off')
    expect(screen.getByTestId('cell')).toHaveClass('c-off')
    expect(screen.getByTestId('rc')).toHaveClass('b-off')
    await user.click(screen.getByTestId('rc'))
    expect(screen.getByTestId('row')).toHaveClass('on')
    expect(screen.getByTestId('cell')).toHaveClass('c-on')
    expect(screen.getByTestId('rc')).toHaveClass('b-on')
    await user.click(screen.getByTestId('st'))
    expect(screen.getByTestId('st')).toHaveClass('dir-ascending')
  })

  it('reads boolean and string inputs as attributes and as bindings', async () => {
    const multiple = signal(false)
    @Component({
      imports: [DataTable],
      template: `<table
          hamurDataTableRoot
          aria-label="M"
          grid
          selectable
          disabled
          data-testid="root"
        >
          <tbody hamurDataTableBody>
            <tr hamurDataTableRow value="a" disabled data-testid="row">
              <td hamurDataTableCell data-testid="cell">1</td>
            </tr>
          </tbody>
        </table>
        <table
          hamurDataTableRoot
          aria-label="B"
          [selectable]="true"
          [multiple]="multiple()"
          data-testid="bound"
        >
          <tbody hamurDataTableBody>
            <tr hamurDataTableRow value="b">
              <td hamurDataTableCell>2</td>
            </tr>
          </tbody>
        </table>`,
    })
    class Host {
      multiple = multiple
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('role', 'grid')
    expect(root).toHaveAttribute('data-grid')
    expect(root).toHaveAttribute('data-selectable')
    expect(root).toHaveAttribute('data-disabled')
    expect(root).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('row')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('cell')).toHaveAttribute('role', 'gridcell')
    expect(screen.getByTestId('bound')).toHaveAttribute('role', 'table')
    expect(screen.getByTestId('bound')).not.toHaveAttribute('data-multiple')
    multiple.set(true)
    await flush()
    expect(screen.getByTestId('bound')).toHaveAttribute('data-multiple')
  })

  it('emits valueChange and sortChange with their payloads and lets details.cancel() refuse', async () => {
    const values = vi.fn()
    const sorts = vi.fn()
    @Component({
      imports: [DataTable],
      template: `<table
        hamurDataTableRoot
        aria-label="M"
        grid
        selectable
        selectOnPress
        (valueChange)="
          values($event.value, $event.details.reason); refuse && $event.details.cancel()
        "
        (sortChange)="sorts($event.value, $event.details.reason); refuse && $event.details.cancel()"
      >
        <thead hamurDataTableHeader>
          <tr hamurDataTableRow>
            <th hamurDataTableColumnHeader column="n">
              <button hamurDataTableSortTrigger data-testid="st">N</button>
            </th>
          </tr>
        </thead>
        <tbody hamurDataTableBody>
          <tr hamurDataTableRow value="a" data-testid="a">
            <td hamurDataTableCell data-testid="a-cell">A</td>
          </tr>
          <tr hamurDataTableRow value="b" data-testid="b">
            <td hamurDataTableCell data-testid="b-cell">B</td>
          </tr>
        </tbody>
      </table>`,
    })
    class Host {
      values = values
      sorts = sorts
      refuse = true
    }
    const { user, component } = await render(Host)
    await user.click(screen.getByTestId('a-cell'))
    expect(values).toHaveBeenCalledTimes(1)
    expect(values.mock.calls[0][0]).toBe('a')
    expect(screen.getByTestId('a')).not.toHaveAttribute('data-selected')
    await user.click(screen.getByTestId('st'))
    expect(sorts.mock.calls[0][0]).toEqual({ column: 'n', direction: 'ascending' })
    expect(sorts.mock.calls[0][1]).toBe('trigger-press')
    expect(screen.getByRole('columnheader')).not.toHaveAttribute('aria-sort')
    component.refuse = false
    await user.click(screen.getByTestId('b-cell'))
    expect(screen.getByTestId('b')).toHaveAttribute('data-selected')
    await user.click(screen.getByTestId('st'))
    expect(screen.getByRole('columnheader')).toHaveAttribute('aria-sort', 'ascending')
  })

  it('names the table by its caption, reads onAction as an input and throws outside a Root', async () => {
    const action = vi.fn()
    @Component({
      imports: [DataTable],
      template: `<table hamurDataTableRoot grid>
        <caption hamurDataTableCaption>
          Members
        </caption>
        <tbody hamurDataTableBody>
          <tr hamurDataTableRow value="a" [onAction]="onAction" data-testid="a">
            <td hamurDataTableCell data-testid="cell">A</td>
          </tr>
        </tbody>
      </table>`,
    })
    class Host {
      onAction = action
    }
    const { user } = await render(Host)
    expect(screen.getByRole('grid', { name: 'Members' })).toBeTruthy()
    await user.tab()
    await user.keyboard('{Enter}')
    expect(action).toHaveBeenCalledTimes(1)

    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    @Component({
      imports: [DataTable],
      template: `<tr hamurDataTableRow></tr>`,
    })
    class Bare {}
    await expect(render(Bare)).rejects.toThrow(/DataTableRootContext is missing/)
    error.mockRestore()
  })
})
