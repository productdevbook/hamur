import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-data-table class="data-table" id="members">
  <table>
    <caption data-slot="data-table-caption" class="data-table-caption">
      Members<span class="sr-only"> (column headers with buttons are sortable)</span>
    </caption>
    <thead data-slot="data-table-header">
      <tr data-slot="data-table-row">
        <th data-slot="data-table-column-header" class="data-table-head" column="name">
          <hamur-data-table-sort-trigger>
            <button class="data-table-sort">
              Name
              <hamur-data-table-sort-indicator
                class="data-table-sort-indicator"
              ></hamur-data-table-sort-indicator>
            </button>
          </hamur-data-table-sort-trigger>
        </th>
        <th data-slot="data-table-column-header" class="data-table-head" column="role">
          <hamur-data-table-sort-trigger>
            <button class="data-table-sort">
              Role
              <hamur-data-table-sort-indicator
                class="data-table-sort-indicator"
              ></hamur-data-table-sort-indicator>
            </button>
          </hamur-data-table-sort-trigger>
        </th>
        <th data-slot="data-table-column-header" class="data-table-head">Email</th>
      </tr>
    </thead>
    <tbody data-slot="data-table-body">
      <tr data-slot="data-table-row" class="data-table-row" value="grace">
        <th data-slot="data-table-row-header" class="data-table-cell">Grace Hopper</th>
        <td data-slot="data-table-cell" class="data-table-cell">Editor</td>
        <td data-slot="data-table-cell" class="data-table-cell">
          <a class="data-table-link" href="mailto:grace@example.com">grace@example.com</a>
        </td>
      </tr>
      <tr data-slot="data-table-row" class="data-table-row" value="ada">
        <th data-slot="data-table-row-header" class="data-table-cell">Ada Lovelace</th>
        <td data-slot="data-table-cell" class="data-table-cell">Admin</td>
        <td data-slot="data-table-cell" class="data-table-cell">
          <a class="data-table-link" href="mailto:ada@example.com">ada@example.com</a>
        </td>
      </tr>
      <tr data-slot="data-table-row" class="data-table-row" value="katherine">
        <th data-slot="data-table-row-header" class="data-table-cell">Katherine Johnson</th>
        <td data-slot="data-table-cell" class="data-table-cell">Viewer</td>
        <td data-slot="data-table-cell" class="data-table-cell">
          <a class="data-table-link" href="mailto:katherine@example.com">katherine@example.com</a>
        </td>
      </tr>
      <tr data-slot="data-table-row" class="data-table-row" value="alan">
        <th data-slot="data-table-row-header" class="data-table-cell">Alan Turing</th>
        <td data-slot="data-table-cell" class="data-table-cell">Editor</td>
        <td data-slot="data-table-cell" class="data-table-cell">
          <a class="data-table-link" href="mailto:alan@example.com">alan@example.com</a>
        </td>
      </tr>
    </tbody>
  </table>
</hamur-data-table>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/data-table')
      const document = webDocument(el)

      // The table holds the sort only; the page orders its rows.
      const table = document.querySelector('#members')
      const body = table.querySelector('tbody')
      const rows = [...body.rows]
      table.addEventListener('sortchange', (event) => {
        const sort = event.detail.value
        const cellOf = (row: HTMLTableRowElement) =>
          row.cells[sort.column === 'name' ? 0 : 1].textContent
        const sorted = sort
          ? rows.toSorted(
              (a, b) =>
                cellOf(a).localeCompare(cellOf(b)) * (sort.direction === 'ascending' ? 1 : -1),
            )
          : rows
        body.append(...sorted)
      })
    })()
  },
})
