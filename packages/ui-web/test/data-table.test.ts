import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/data-table/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

/** A table of one body row `ada` with a RowCheckbox, its row's `value` set before it upgrades when given. */
function mount(root: string, before?: Record<string, unknown>) {
  const template = document.createElement('template')
  template.innerHTML = `<hamur-data-table ${root}><table aria-label="People"><tbody data-slot="data-table-body"><tr data-slot="data-table-row" value="ada"><td data-slot="data-table-cell"><hamur-data-table-row-checkbox>Select</hamur-data-table-row-checkbox></td><th data-slot="data-table-row-header">Ada</th></tr></tbody></table></hamur-data-table>`
  if (before) Object.assign(template.content.querySelector('tr')!, before)
  document.body.append(template.content)
  const host = document.querySelector('hamur-data-table')!
  const changes: unknown[] = []
  host.addEventListener('valuechange', (event) => changes.push((event as CustomEvent).detail.value))
  return { row: host.querySelector('tr')!, changes }
}

describe('DataTable native row properties', () => {
  it('selects the value a row is given as a property after it is bound', async () => {
    const { row, changes } = mount('selectable multiple')
    await tick()
    ;(row as unknown as { value: string }).value = 'grace'
    await tick()
    await userEvent.click(document.querySelector('hamur-data-table-row-checkbox')!)
    expect(changes).toEqual([['grace']])
  })

  it('selects the value a row was given as a property before it was bound', async () => {
    const { changes } = mount('selectable multiple', { value: 'katherine' })
    await tick()
    await userEvent.click(document.querySelector('hamur-data-table-row-checkbox')!)
    expect(changes).toEqual([['katherine']])
  })

  it('runs the onAction a row is given after it is bound', async () => {
    const { row } = mount('grid')
    await tick()
    const onAction = vi.fn()
    ;(row as unknown as { onAction: () => void }).onAction = onAction
    await tick()
    await userEvent.click(row.querySelector('th')!)
    expect(onAction).toHaveBeenCalledTimes(1)
  })
})
