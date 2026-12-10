import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reset } from '@hamur/ui-utils/warn'
import { MeterGroup } from '../src/meter-group'
import { ProgressGroup } from '../src/progress-group'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

const GROUPS = [
  { name: 'MeterGroup', Group: MeterGroup },
  { name: 'ProgressGroup', Group: ProgressGroup },
] as const

interface Layout {
  value: readonly number[] | null
  items: readonly number[]
  indicators?: readonly number[]
}

let warnSpy: ReturnType<typeof vi.spyOn>
let cleanup: (() => void) | undefined

beforeEach(() => {
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  cleanup?.()
  cleanup = undefined
  warnSpy.mockRestore()
  reset()
})

async function render(Group: (typeof GROUPS)[number]['Group'], layout: Layout) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  const draw = (next: Layout) => (
    <Group.Root value={next.value as number[]}>
      <Group.Track>
        {(next.indicators ?? []).map((index) => (
          <Group.Indicator key={index} index={index} />
        ))}
      </Group.Track>
      {next.items.map((index) => (
        <Group.Item key={index} index={index}>
          <Group.ItemLabel>Item {index}</Group.ItemLabel>
        </Group.Item>
      ))}
    </Group.Root>
  )
  await act(async () => root.render(draw(layout)))
  cleanup = () => {
    act(() => root.unmount())
    container.remove()
  }
  return {
    async update(next: Layout) {
      await act(async () => root.render(draw(next)))
    },
  }
}

const messages = () => warnSpy.mock.calls.map((call) => String(call[0]))

describe.each(GROUPS)('$name development warnings', ({ name, Group }) => {
  it('does not warn when every entry has an Item and every index is in range', async () => {
    await render(Group, { value: [10, 20], items: [0, 1], indicators: [0, 1] })

    expect(messages()).toEqual([])
  })

  it('warns once that an entry with no Item cannot be reached by screen readers', async () => {
    const { update } = await render(Group, { value: [10, 20, 30], items: [0, 2] })

    expect(messages()).toHaveLength(1)
    expect(messages()[0]).toContain(`<${name}.Item index={1}>`)
    expect(messages()[0]).toContain('screen readers cannot reach the value at index 1')

    await update({ value: [11, 20, 30], items: [0, 2] })
    expect(messages()).toHaveLength(1)
  })

  it('warns when an entry added to value has no Item', async () => {
    const { update } = await render(Group, { value: [10], items: [0] })
    expect(messages()).toEqual([])

    await update({ value: [10, 20], items: [0] })
    expect(messages()).toHaveLength(1)
    expect(messages()[0]).toContain(`<${name}.Item index={1}>`)
  })

  it('warns when an Item index is outside value', async () => {
    await render(Group, { value: [10, 20], items: [0, 1, 2] })

    expect(messages()).toHaveLength(1)
    expect(messages()[0]).toContain(`<${name}.Item> has index 2`)
  })

  it('warns when an Indicator index is outside value', async () => {
    await render(Group, { value: [10, 20], items: [0, 1], indicators: [0, 3] })

    expect(messages()).toHaveLength(1)
    expect(messages()[0]).toContain(`<${name}.Indicator> has index 3`)
  })
})

describe('ProgressGroup development warnings while indeterminate', () => {
  it('does not check the indices of an indeterminate group', async () => {
    const { update } = await render(ProgressGroup, {
      value: null,
      items: [0, 1, 2],
      indicators: [0, 1, 2],
    })
    expect(messages()).toEqual([])

    await update({ value: [10, 20], items: [0, 1, 2], indicators: [0, 1, 2] })
    expect(messages()).toHaveLength(2)
  })
})
