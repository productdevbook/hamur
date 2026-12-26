import * as React from 'react'
import { describe, it, expect } from 'vitest'
import { act } from '#test-act'
import { createRenderer } from '#test-utils'
import { Toggle } from '#controls/toggle'
import { Collapsible } from '#controls/collapsible'
import { createAgent } from '../../../../packages/ui-dom/src/agent/index'

import { Input } from '#controls/input'
import { Dialog } from '#controls/dialog'
import { SearchField } from '#controls/search-field'
import { Slider } from '#controls/slider'
import { Popover } from '#controls/popover'
import { Listbox } from '#controls/listbox'
import { DateField } from '#controls/date-field'
import { Pagination } from '#controls/pagination'
import { Marquee } from '#controls/marquee'
import { Select } from '#controls/select'
import { Log } from '#controls/log'
import { Field } from '#controls/field'
import { Form } from '#controls/form'
import { Tabs } from '#controls/tabs'
import { RadioGroup } from '#controls/radio-group'
import { Radio } from '#controls/radio'
import { Combobox } from '#controls/combobox'
import { Tree } from '#controls/tree/index'
import { TimeField } from '#controls/time-field'
import { NumberField } from '#controls/number-field'
import { TagsInput } from '#controls/tags-input'
import { DataTable } from '#controls/data-table'
import { ZoomableView } from '#controls/zoomable-view'
import { CurrencyInput } from '#controls/currency-input'
import { Button } from '#controls/button'
describe('agent actions', () => {
  const { render } = createRenderer()
  it('keeps a private search input out of its parent state', async () => {
    await render(
      <SearchField.Root defaultValue="canary">
        <SearchField.Input aria-label="Search" data-agent-secret="" />
      </SearchField.Root>,
    )
    const agent = createAgent({ allow: () => true })
    try {
      expect(JSON.stringify(agent.snapshot())).not.toContain('canary')
    } finally {
      agent.destroy()
    }
  })
  it('reports a successful open when a modal hides its trigger', async () => {
    await render(
      <Dialog.Root>
        <Dialog.Trigger>Settings</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Popup>
            <Dialog.Title>Settings</Dialog.Title>
            <Dialog.Close>Close</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>,
    )
    const agent = createAgent({ allow: () => true })
    try {
      const { ref } = agent.query({ kind: 'dialog' }).entries[0]
      await act(async () => {
        const result = await agent.act({
          steps: [{ ref, action: 'setOpen', args: { open: true } }],
        })
        expect(document.querySelector('[role=dialog]')).not.toBeNull()
        expect(result.ok, JSON.stringify(result)).toBe(true)
      })
    } finally {
      agent.destroy()
    }
  })
  it.each(['disabled', 'confirm', 'missing', 'enabled'])(
    'checks a %s sort trigger',
    async (mode) => {
      let calls = 0
      await render(
        <DataTable.Root aria-label="Members" onSortChange={() => calls++}>
          <DataTable.Header>
            <DataTable.Row>
              <DataTable.ColumnHeader column="name">
                {mode === 'missing' ? (
                  'Name'
                ) : (
                  <DataTable.SortTrigger
                    disabled={mode === 'disabled'}
                    data-agent-confirm={mode === 'confirm' ? 'Sort' : undefined}
                  >
                    Name
                  </DataTable.SortTrigger>
                )}
              </DataTable.ColumnHeader>
            </DataTable.Row>
          </DataTable.Header>
          <DataTable.Body>
            <DataTable.Row value="a">
              <DataTable.Cell>June</DataTable.Cell>
            </DataTable.Row>
          </DataTable.Body>
        </DataTable.Root>,
      )
      const agent = createAgent({ allow: ({ text }) => text === undefined })
      try {
        const { ref } = agent.query({ kind: 'data-table' }).entries[0]
        await act(async () => {
          const sort = { column: 'name', direction: 'ascending' }
          const result = await agent.act({ steps: [{ ref, action: 'setSort', args: { sort } }] })
          expect(calls, JSON.stringify(result)).toBe(mode === 'enabled' ? 1 : 0)
          expect(result.ok).toBe(mode === 'enabled')
        })
      } finally {
        agent.destroy()
      }
    },
  )
  it('rejects a scalar for a single-thumb array slider', async () => {
    await render(
      <Slider.Root defaultValue={[10]}>
        <Slider.Control>
          <Slider.Thumb aria-label="Volume" />
        </Slider.Control>
      </Slider.Root>,
    )
    const agent = createAgent({ allow: () => true })
    try {
      const { ref } = agent.query({ kind: 'slider' }).entries[0]
      await act(async () => {
        const result = await agent.act({
          steps: [{ ref, action: 'setValue', args: { value: 30 } }],
        })
        expect(result.ok).toBe(false)
      })
      expect(agent.query({ kind: 'slider' }).entries[0].state.value).toEqual([10])
    } finally {
      agent.destroy()
    }
  })
  it('writes only to the search field’s own input', async () => {
    await render(
      <SearchField.Root>
        <Input aria-label="Other" />
        <SearchField.Input aria-label="Search" />
      </SearchField.Root>,
    )
    const agent = createAgent({ allow: () => true })
    try {
      const { ref } = agent.query({ kind: 'search-field' }).entries[0]
      await act(async () => {
        const result = await agent.act({
          steps: [{ ref, action: 'setValue', args: { value: 'Oslo' } }],
        })
        expect(document.querySelector('[aria-label=Other]')).toHaveValue('')
        expect(result.ok).toBe(true)
        expect(document.querySelector('[aria-label=Search]')).toHaveValue('Oslo')
      })
    } finally {
      agent.destroy()
    }
  })
  it('omits ambiguous choices with the same value', async () => {
    await render(
      <Select.Root
        items={[
          { value: 'a', label: 'Oslo' },
          { value: 'a', label: 'Paris' },
          { value: 'b', label: 'Rome' },
        ]}
      >
        <Select.Trigger aria-label="City" />
      </Select.Root>,
    )
    const agent = createAgent({ allow: () => true })
    try {
      const entry = agent.query({ kind: 'select' }).entries[0]
      expect(entry.choices?.map((choice) => choice.label)).toEqual(['Rome'])
    } finally {
      agent.destroy()
    }
  })
  it('respects field confirmation when validating through the form', async () => {
    let calls = 0
    await render(
      <Form>
        <Field.Root
          name="city"
          data-agent-confirm="Check online"
          validate={() => {
            calls++
            return null
          }}
        >
          <Input aria-label="City" />
        </Field.Root>
      </Form>,
    )
    const agent = createAgent({ allow: ({ text }) => text === undefined })
    try {
      const { ref } = agent.query({ kind: 'form' }).entries[0]
      await act(async () => {
        expect((await agent.act({ steps: [{ ref, action: 'validate' }] })).ok).toBe(false)
      })
      expect(calls).toBe(0)
    } finally {
      agent.destroy()
    }
  })
  it('does not clear a disabled selection when setting a multiple listbox', async () => {
    await render(
      <Listbox.Root aria-label="City" multiple defaultValue={['a']}>
        <Listbox.Item value="a" disabled>
          Oslo
        </Listbox.Item>
        <Listbox.Item value="b">Paris</Listbox.Item>
      </Listbox.Root>,
    )
    const agent = createAgent({ allow: () => true })
    try {
      const entry = agent.query({ kind: 'listbox' }).entries[0]
      const value = [entry.choices!.find((choice) => choice.label === 'Paris')!.key]
      await act(async () => {
        const result = await agent.act({
          steps: [{ ref: entry.ref, action: 'setValue', args: { value } }],
        })
        expect(result.ok).toBe(false)
      })
      expect(document.querySelector('[role=option]')).toHaveAttribute('aria-selected', 'true')
    } finally {
      agent.destroy()
    }
  })
  it('expires a choice key when its value is reused for a different label', async () => {
    await render(
      <Listbox.Root aria-label="City">
        <Listbox.Item value="a">Oslo</Listbox.Item>
      </Listbox.Root>,
    )
    const agent = createAgent({ allow: () => true })
    try {
      const entry = agent.query({ kind: 'listbox' }).entries[0]
      const value = entry.choices![0].key
      document.querySelector('[role=option]')!.textContent = 'Paris'
      const result = await agent.act({
        steps: [{ ref: entry.ref, action: 'setValue', args: { value } }],
      })
      expect(result.ok).toBe(false)
      expect(agent.query({ kind: 'listbox' }).entries[0].state.value).toBe(entry.state.value)
    } finally {
      agent.destroy()
    }
  })
  it('keeps nested radio choices in their own group', async () => {
    await render(
      <RadioGroup aria-label="Outer">
        <Radio.Root value="a" aria-label="Oslo" />
        <RadioGroup aria-label="Inner">
          <Radio.Root value="b" aria-label="Paris" />
        </RadioGroup>
      </RadioGroup>,
    )
    const agent = createAgent({ allow: () => true })
    try {
      const groups = agent.query({ kind: 'radio-group' }).entries
      expect(groups.map((group) => group.choices?.map((choice) => choice.label))).toEqual([
        ['Oslo'],
        ['Paris'],
      ])
    } finally {
      agent.destroy()
    }
  })
  async function change(node: React.ReactElement, kind: string, key: string, value: unknown) {
    await render(node)
    const agent = createAgent({ allow: () => true })
    try {
      const entry = agent.query({ kind }).entries[0]
      expect(entry, kind).toBeDefined()
      let result: any
      await act(async () => {
        result = await agent.act({
          steps: [
            {
              ref: entry.ref,
              action: 'set' + key[0].toUpperCase() + key.slice(1),
              args: { [key]: value },
            },
          ],
        })
      })
      expect(result.steps[0], JSON.stringify({ result, entry })).toMatchObject({
        ok: true,
        changed: { [key]: value },
      })
      expect(agent.query({ kind }).entries[0].state[key]).toEqual(value)
    } finally {
      agent.destroy()
    }
  }
  it('toggles', () => change(<Toggle>Pin</Toggle>, 'toggle', 'pressed', true))
  it('discloses', () =>
    change(
      <Collapsible.Root>
        <Collapsible.Trigger>More</Collapsible.Trigger>
        <Collapsible.Panel>Content</Collapsible.Panel>
      </Collapsible.Root>,
      'collapsible',
      'open',
      true,
    ))
  it('changes an input', () => change(<Input aria-label="Name" />, 'input', 'value', 'June'))
  it('moves a slider', () =>
    change(
      <Slider.Root defaultValue={10}>
        <Slider.Control>
          <Slider.Thumb aria-label="Volume" />
        </Slider.Control>
      </Slider.Root>,
      'slider',
      'value',
      30,
    ))
  it('opens a popup', () =>
    change(
      <Popover.Root>
        <Popover.Trigger>More</Popover.Trigger>
      </Popover.Root>,
      'popover',
      'open',
      true,
    ))
  it('selects by a scoped key', async () => {
    await render(
      <Listbox.Root aria-label="City">
        <Listbox.Item value="a">Oslo</Listbox.Item>
      </Listbox.Root>,
    )
    const agent = createAgent({ allow: () => true })
    try {
      const entry = agent.query({ kind: 'listbox' }).entries[0]
      const value = entry.choices![0].key
      await act(async () => {
        expect(
          (await agent.act({ steps: [{ ref: entry.ref, action: 'setValue', args: { value } }] }))
            .ok,
        ).toBe(true)
      })
      expect(agent.query({ kind: 'listbox' }).entries[0].state.value).toBe(value)
    } finally {
      agent.destroy()
    }
  })
  it('sets a local date', () =>
    change(
      <DateField.Root aria-label="Birthday">
        <DateField.Input />
      </DateField.Root>,
      'date-field',
      'value',
      '2028-02-29',
    ))
  it('sorts a column', () =>
    change(
      <DataTable.Root aria-label="Members">
        <DataTable.Header>
          <DataTable.Row>
            <DataTable.ColumnHeader column="name">
              <DataTable.SortTrigger>Name</DataTable.SortTrigger>
            </DataTable.ColumnHeader>
          </DataTable.Row>
        </DataTable.Header>
        <DataTable.Body>
          <DataTable.Row value="a">
            <DataTable.Cell>June</DataTable.Cell>
          </DataTable.Row>
        </DataTable.Body>
      </DataTable.Root>,
      'data-table',
      'sort',
      { column: 'name', direction: 'ascending' },
    ))
  it('changes zoom', () =>
    change(
      <ZoomableView.Root>
        <ZoomableView.Viewport>
          <ZoomableView.Content>Map</ZoomableView.Content>
        </ZoomableView.Viewport>
      </ZoomableView.Root>,
      'zoomable-view',
      'zoom',
      2,
    ))
  it('sets an exact decimal', () =>
    change(
      <CurrencyInput.Root currency="USD" locale="en-US">
        <CurrencyInput.Input aria-label="Amount" />
      </CurrencyInput.Root>,
      'currency-input',
      'value',
      '12.34',
    ))
  it('changes page', () =>
    change(
      <Pagination.Root totalPages={5}>
        <Pagination.Next>Next</Pagination.Next>
      </Pagination.Root>,
      'pagination',
      'value',
      2,
    ))
  it('pauses motion', () =>
    change(
      <Marquee.Root defaultPlaying>
        <Marquee.PlayControl>Pause</Marquee.PlayControl>
        <Marquee.Viewport>
          <Marquee.Content>Updates</Marquee.Content>
        </Marquee.Viewport>
      </Marquee.Root>,
      'marquee',
      'playing',
      false,
    ))
  it('changes following', () =>
    change(
      <Log.Root defaultFollowing aria-label="Updates">
        <Log.Viewport aria-label="Updates">
          <Log.Content>News</Log.Content>
        </Log.Viewport>
      </Log.Root>,
      'log',
      'following',
      false,
    ))
  it('selects an unmounted option without opening its popup', async () => {
    await render(
      <Select.Root items={[{ value: 'a', label: 'Oslo' }]}>
        <Select.Trigger aria-label="City" />
      </Select.Root>,
    )
    const agent = createAgent({ allow: () => true })
    try {
      const entry = agent.query({ kind: 'select', text: 'Oslo' }).entries[0]
      const value = entry.choices![0].key
      await act(async () => {
        expect(
          (await agent.act({ steps: [{ ref: entry.ref, action: 'setValue', args: { value } }] }))
            .ok,
        ).toBe(true)
      })
      expect(agent.query({ kind: 'select' }).entries[0].state.value).toBe(value)
    } finally {
      agent.destroy()
    }
  })

  it('reports asynchronous errors under the field name', async () => {
    await render(
      <Form>
        <Field.Root
          name="city"
          validate={async () => {
            await new Promise((r) => setTimeout(r, 25))
            return 'Choose a city'
          }}
        >
          <Field.Label>City</Field.Label>
          <Input />
          <Field.Error />
        </Field.Root>
      </Form>,
    )
    const agent = createAgent({ allow: () => true })
    try {
      const entry = agent.query({ kind: 'form' }).entries[0]
      await act(async () => {
        expect(
          (
            await agent.act({
              steps: [{ ref: entry.ref, action: 'validate', args: { fieldName: 'city' } }],
            })
          ).ok,
        ).toBe(true)
      })
      const field = agent.query({ kind: 'field', text: 'Choose a city' }).entries[0]
      expect(field).toMatchObject({ name: 'city', errors: ['Choose a city'] })
    } finally {
      agent.destroy()
    }
  })
  async function choose(node: React.ReactElement, kind: string, label: string) {
    await render(node)
    const agent = createAgent({ allow: () => true })
    try {
      const entry = agent.query({ kind }).entries[0]
      const option = entry.choices?.find((c) => c.label === label)
      expect(option, JSON.stringify(entry)).toBeDefined()
      const value = option!.key
      await act(async () => {
        const result = await agent.act({
          steps: [{ ref: entry.ref, action: 'setValue', args: { value } }],
        })
        expect(result.ok, JSON.stringify(result)).toBe(true)
      })
      expect(agent.query({ kind }).entries[0].state.value).toBe(value)
    } finally {
      agent.destroy()
    }
  }
  it('selects an offscreen row', () =>
    choose(
      <Listbox.Root aria-label="Rows" items={['Oslo', 'Paris']} virtualized>
        <Listbox.Item value="Oslo" index={0}>
          Oslo
        </Listbox.Item>
      </Listbox.Root>,
      'listbox',
      'Paris',
    ))
  it('selects a tab', () =>
    choose(
      <Tabs.Root defaultValue="a">
        <Tabs.List aria-label="City">
          <Tabs.Tab value="a">Oslo</Tabs.Tab>
          <Tabs.Tab value="b">Paris</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="a">A</Tabs.Panel>
        <Tabs.Panel value="b">B</Tabs.Panel>
      </Tabs.Root>,
      'tabs',
      'Paris',
    ))
  it('selects a radio', () =>
    choose(
      <RadioGroup aria-label="City">
        <Radio.Root value="a" aria-label="Oslo" />
        <Radio.Root value="b" aria-label="Paris" />
      </RadioGroup>,
      'radio-group',
      'Paris',
    ))
  it('selects a closed combobox choice', () =>
    choose(
      <Combobox.Root items={['Oslo', 'Paris']}>
        <Combobox.Input aria-label="City" />
      </Combobox.Root>,
      'combobox',
      'Paris',
    ))
  it('selects a tree item', () =>
    choose(
      <Tree.Root aria-label="City">
        <Tree.Item value="Paris">
          <Tree.ItemContent>
            <Tree.ItemText>Paris</Tree.ItemText>
          </Tree.ItemContent>
        </Tree.Item>
      </Tree.Root>,
      'tree',
      'Paris',
    ))

  it('sets a local time', () =>
    change(
      <TimeField.Root aria-label="Start">
        <TimeField.Input />
      </TimeField.Root>,
      'time-field',
      'value',
      '15:30',
    ))
  it('sets a bounded number', () =>
    change(
      <NumberField.Root min={0} max={10}>
        <NumberField.Input aria-label="Seats" />
      </NumberField.Root>,
      'number-field',
      'value',
      4,
    ))
  it('leaves commands to a person', async () => {
    await render(<Button>Buy</Button>)
    const agent = createAgent({ allow: () => true })
    try {
      const entry = agent.query({ kind: 'button' }).entries[0]
      expect(entry.actions).toEqual([])
      expect(entry.press).toEqual([])
      expect(entry.person).toContain('person')
      expect((await agent.act({ steps: [{ ref: entry.ref, press: 'root' }] })).ok).toBe(false)
    } finally {
      agent.destroy()
    }
  })
  it('refuses duplicate tags through the component rules', async () => {
    await render(
      <TagsInput.Root>
        <TagsInput.List aria-label="Cities" />
        <TagsInput.Input aria-label="City" />
      </TagsInput.Root>,
    )
    const agent = createAgent({ allow: () => true })
    try {
      const entry = agent.query({ kind: 'tags-input' }).entries[0]
      expect(
        (
          await agent.act({
            steps: [{ ref: entry.ref, action: 'setValue', args: { value: ['Paris', 'Paris'] } }],
          })
        ).ok,
      ).toBe(false)
      expect(agent.query({ kind: 'tags-input' }).entries[0].state.value).toEqual([])
    } finally {
      agent.destroy()
    }
  })
  it('rejects a stale offscreen choice after approval', async () => {
    let disabled = false
    await render(
      <Listbox.Root
        aria-label="Rows"
        items={['Oslo', 'Paris']}
        isItemDisabled={() => disabled}
        virtualized
      >
        <Listbox.Item value="Oslo" index={0}>
          Oslo
        </Listbox.Item>
      </Listbox.Root>,
    )
    const agent = createAgent({
      allow: () => {
        disabled = true
        return true
      },
    })
    try {
      const entry = agent.query({ kind: 'listbox', text: 'Paris' }).entries[0]
      const value = entry.choices![0].key
      expect(
        (await agent.act({ steps: [{ ref: entry.ref, action: 'setValue', args: { value } }] })).ok,
      ).toBe(false)
    } finally {
      agent.destroy()
    }
  })
})
