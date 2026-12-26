import * as React from 'react'
import { describe, it, expect } from 'vitest'
import { createRenderer } from '#test-utils'
import { Toggle } from '#controls/toggle'
import { Collapsible } from '#controls/collapsible'
import { createAgent } from '../../../../packages/ui-dom/src/agent/index'

import { Input } from '#controls/input'
import { Slider } from '#controls/slider'
import { Popover } from '#controls/popover'
import { Listbox } from '#controls/listbox'
import { DateField } from '#controls/date-field'
import { Pagination } from '#controls/pagination'
import { Marquee } from '#controls/marquee'
import { Select } from '#controls/select'
import { Log } from '#controls/log'
describe('agent actions', () => {
  const { render } = createRenderer()
  async function change(node: React.ReactElement, kind: string, key: string, value: unknown) {
    await render(node)
    const agent = createAgent({ allow: () => true })
    try {
      const entry = agent.query({ kind }).entries[0]
      expect(entry, kind).toBeDefined()
      let result: any
      await React.act(async () => {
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
      await React.act(async () => {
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
      await React.act(async () => {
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
})
