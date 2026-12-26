import * as React from 'react'
import { describe, expect, it, onTestFinished } from 'vitest'
import { act } from '#test-act'
import { createRenderer } from '#test-utils'
import { Checkbox } from '#controls/checkbox'
import { CurrencyInput } from '#controls/currency-input'
import { Dialog } from '#controls/dialog'
import { Input } from '#controls/input'
import { Listbox } from '#controls/listbox'
import { NumberField } from '#controls/number-field'
import { RangeCalendar } from '#controls/range-calendar'
import { SearchField } from '#controls/search-field'
import { Switch } from '#controls/switch'
import { TimeField } from '#controls/time-field'
import { Tree } from '#controls/tree/index'
import {
  createAgent,
  type AgentStep,
  type AgentResult,
} from '../../../../packages/ui-dom/src/agent/index'
import { Members } from '../data-table/fixtures'
import { Checkout } from '../stepper/fixtures'

function Directory() {
  const [role, setRole] = React.useState('')
  const [ascending, setAscending] = React.useState(false)
  const editors = ascending ? ['grace', 'linus'] : ['linus', 'grace']
  return (
    <div>
      <SearchField.Root onValueChange={setRole}>
        <SearchField.Input aria-label="Filter by role" />
      </SearchField.Root>
      <Members
        rows={role === 'Editor' ? editors : ['ada', ...editors]}
        rootProps={{
          selectable: true,
          multiple: true,
          onSortChange: (sort: { direction: string } | null) =>
            setAscending(sort?.direction === 'ascending'),
        }}
        options={{ checkbox: true, sortable: true }}
      />
    </div>
  )
}

function Files() {
  const [loaded, setLoaded] = React.useState(false)
  return (
    <Tree.Root
      aria-label="Files"
      loadChildren={async () => {
        await new Promise((resolve) => setTimeout(resolve, 50))
        setLoaded(true)
        return ['budget']
      }}
    >
      <Tree.Item value="reports" expandable>
        <Tree.ItemContent>
          <Tree.ItemToggle />
          <Tree.ItemText>Reports</Tree.ItemText>
        </Tree.ItemContent>
        {loaded && (
          <Tree.Group>
            <Tree.Item value="budget">
              <Tree.ItemContent>
                <Tree.ItemText>Budget.csv</Tree.ItemText>
              </Tree.ItemContent>
            </Tree.Item>
          </Tree.Group>
        )}
      </Tree.Item>
    </Tree.Root>
  )
}

describe('agent tasks', () => {
  const { render } = createRenderer()

  async function visit(page: React.ReactElement) {
    await render(page)
    const agent = createAgent({ allow: ({ text }) => text === undefined })
    onTestFinished(() => agent.destroy())
    async function run(...steps: AgentStep[]) {
      let result!: AgentResult
      await act(async () => {
        result = await agent.act({ steps })
      })
      return result
    }
    const find = (kind: string, text?: string) => {
      const { entries } = agent.query({ kind, text })
      expect(entries, kind).toHaveLength(1)
      return entries[0]
    }
    return { find, run }
  }

  it('sets an exact donation amount before asking for recurring payments', async () => {
    const { run, find } = await visit(
      <div>
        <CurrencyInput.Root currency="USD" locale="en-US">
          <CurrencyInput.Input aria-label="Donation" />
        </CurrencyInput.Root>
        <Switch.Root aria-label="Recurring" data-agent-confirm="Repeat monthly" />
      </div>,
    )
    const amount = find('currency-input')
    const set = (value: string) => ({ ref: amount.ref, action: 'setValue', args: { value } })
    expect((await run(set('25.501'))).ok).toBe(false)
    const result = await run(set('25.50'), {
      ref: find('switch').ref,
      action: 'setChecked',
      args: { checked: true },
    })
    expect(result.steps).toMatchObject([
      { ok: true, changed: { value: '25.5' } },
      { ok: false, reason: 'Refused by allow: Repeat monthly' },
    ])
    expect(find('currency-input').state.value).toBe('25.5')
    expect((await run(set('25.50'))).steps).toMatchObject([{ ok: true, changed: {} }])
    expect(find('switch').state.checked).toBe(false)
  })

  it('checks availability relative to the requested arrival before booking', async () => {
    const { run, find } = await visit(
      <div>
        <NumberField.Root defaultValue={1} min={1}>
          <NumberField.Input aria-label="Seats" />
        </NumberField.Root>
        <RangeCalendar.Root
          aria-label="Stay"
          today="2027-11-01"
          isDateUnavailable={(date, anchor) => anchor === '2027-11-10' && date === '2027-11-12'}
        >
          <RangeCalendar.Heading />
        </RangeCalendar.Root>
      </div>,
    )
    const ref = find('range-calendar').ref
    const stay = (start: string, end: string) => ({
      ref,
      action: 'setValue',
      args: { value: { start, end } },
    })
    const result = await run(
      { ref: find('number-field').ref, action: 'setValue', args: { value: 2 } },
      stay('2027-11-10', '2027-11-12'),
    )
    expect(result.steps).toMatchObject([
      { ok: true },
      { ok: false, reason: expect.stringContaining('2027-11-12') },
    ])
    expect(find('range-calendar').state.value).toBeFalsy()
    expect((await run(stay('2027-11-15', '2027-11-17'))).ok).toBe(true)
  })

  it('finds a named filter and selects the matching table row', async () => {
    const { run, find } = await visit(<Directory />)
    const filter = find('search-field', 'Filter by role')
    expect((await run({ ref: filter.ref, action: 'setValue', args: { value: 'Editor' } })).ok).toBe(
      true,
    )
    const row = find('data-table', 'Grace Hopper')
    const value = row.choices!.map((choice) => choice.key)
    expect(value).toHaveLength(1)
    expect((await run({ ref: row.ref, action: 'setValue', args: { value } })).ok).toBe(true)
    expect(find('data-table').state.value).toEqual(value)
  })

  it('accepts the filter name without confusing its input for a second filter', async () => {
    const { run, find } = await visit(<Directory />)
    const { label } = find('search-field', 'Filter by role')
    const result = await run({ label, action: 'setValue', args: { value: 'Editor' } })
    expect(result.ok, JSON.stringify(result)).toBe(true)
    expect(find('data-table').choices).toHaveLength(2)
  })

  it('returns the filtered rows in their new order after sorting', async () => {
    const { run, find } = await visit(<Directory />)
    const filter = find('search-field', 'Filter by role')
    const ref = find('data-table').ref
    const sort = { column: 'name', direction: 'ascending' }
    const result = await run(
      { ref: filter.ref, action: 'setValue', args: { value: 'Editor' } },
      { ref, action: 'setSort', args: { sort } },
    )
    expect(result.ok).toBe(true)
    const choices = find('data-table').choices!
    expect(choices.map((choice) => choice.label)).toEqual([
      expect.stringContaining('Grace Hopper'),
      expect.stringContaining('Linus Torvalds'),
    ])
    const value = choices.map((choice) => choice.key)
    expect((await run({ ref, action: 'setValue', args: { value } })).ok).toBe(true)
    expect(find('data-table').state.value).toEqual(value)
  })

  it('reports the available sort columns when the heading is not the column key', async () => {
    const { run, find } = await visit(
      <Members options={{ sortable: true, triggerProps: { role: { disabled: true } } }} />,
    )
    const ref = find('data-table').ref
    const sort = (column: string) => ({
      ref,
      action: 'setSort',
      args: { sort: { column, direction: 'ascending' } },
    })
    const result = await run(sort('Name'))
    expect(result.steps).toMatchObject([{ ok: false, reason: expect.stringContaining('name') }])
    expect(JSON.stringify(result)).not.toContain('role')
    expect((await run(sort('name'))).ok).toBe(true)
  })

  it('loads a folder before reporting expansion and offers its file for selection', async () => {
    const { run, find } = await visit(<Files />)
    const folder = find('tree', 'Reports')
    const expanded = [folder.choices![0].key]
    expect((await run({ ref: folder.ref, action: 'setExpanded', args: { expanded } })).ok).toBe(
      true,
    )
    const file = find('tree', 'Budget')
    const value = file.choices![0].key
    expect((await run({ ref: file.ref, action: 'setValue', args: { value } })).ok).toBe(true)
    expect(find('tree').state.value).toBe(value)
  })

  it.each([
    { name: 'empty', loadChildren: async () => [], error: 'A folder is empty' },
    {
      name: 'unreachable',
      loadChildren: () => Promise.reject(new Error('offline')),
      error: 'could not be loaded',
    },
  ])('says why an $name folder stays closed', async ({ loadChildren, error }) => {
    const { run, find } = await visit(
      <Tree.Root aria-label="Files" loadChildren={loadChildren}>
        <Tree.Item value="reports" expandable>
          <Tree.ItemContent>
            <Tree.ItemText>Reports</Tree.ItemText>
          </Tree.ItemContent>
        </Tree.Item>
      </Tree.Root>,
    )
    const folder = find('tree')
    const expanded = [folder.choices![0].key]
    const result = await run({ ref: folder.ref, action: 'setExpanded', args: { expanded } })
    expect(result.ok).toBe(false)
    expect(JSON.stringify(result)).toContain(error)
    expect(find('tree').state.expanded).toBeUndefined()
  })

  it('edits an address and advances to review in a modal', async () => {
    const { run, find } = await visit(
      <Dialog.Root>
        <Dialog.Trigger>Order</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Popup>
            <Dialog.Title>Order</Dialog.Title>
            <Checkout
              steps={['address', 'review']}
              options={{ content: { address: <Input aria-label="Address" /> } }}
            />
            <Dialog.Close>Close</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>,
    )
    const ref = find('dialog', 'Order').ref
    const toggle = (open: boolean) => ({ ref, action: 'setOpen', args: { open } })
    expect((await run(toggle(true))).ok).toBe(true)
    const address = find('input', 'Address')
    expect(
      (await run({ ref: address.ref, action: 'setValue', args: { value: '1 High Street' } })).ok,
    ).toBe(true)
    const review = find('stepper', 'Review')
    expect(review.choices).toHaveLength(1)
    const value = review.choices![0].key
    expect((await run({ ref: review.ref, action: 'setValue', args: { value } })).ok).toBe(true)
    expect(find('stepper').state.value).toBe(value)
    expect((await run(toggle(false))).ok).toBe(true)
  })

  it('keeps reminder times distinguishable after editing', async () => {
    const { run, find } = await visit(
      <div>
        <TimeField.Root aria-label="Morning">
          <TimeField.Input />
        </TimeField.Root>
        <TimeField.Root aria-label="Evening">
          <TimeField.Input />
        </TimeField.Root>
        <Checkbox.Root aria-label="Reminders" />
      </div>,
    )
    const ref = find('time-field', 'Morning').ref
    const result = await run(
      { ref, action: 'setValue', args: { value: '08:15' } },
      { ref: find('checkbox').ref, action: 'setChecked', args: { checked: true } },
    )
    expect(result.ok).toBe(true)
    expect(find('time-field', 'Morning').state.value).toBe('08:15')
    expect(find('time-field', 'Evening').state.value).toBeNull()
  })

  it('explains why a multiple selection with a locked stop cannot be replaced', async () => {
    const { run, find } = await visit(
      <div>
        <Input aria-label="Route" />
        <Listbox.Root aria-label="Stops" multiple defaultValue={['base']}>
          <Listbox.Item disabled value="base">
            Office
          </Listbox.Item>
          <Listbox.Item value="a">Oslo</Listbox.Item>
        </Listbox.Root>
      </div>,
    )
    const stops = find('listbox', 'Oslo')
    const result = await run(
      { ref: find('input').ref, action: 'setValue', args: { value: 'Visits' } },
      { ref: stops.ref, action: 'setValue', args: { value: [stops.choices![0].key] } },
    )
    expect(result.steps).toMatchObject([
      { ok: true },
      { ok: false, reason: expect.stringContaining('person') },
    ])
    expect(JSON.stringify(result)).not.toContain('Office')
  })
})
