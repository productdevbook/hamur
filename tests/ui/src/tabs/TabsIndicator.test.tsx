import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, screen } from '@mui/internal-test-utils'
import { Tabs } from '@base-ui/react/tabs'
import { frames, settle } from '../neutral/timing'
import { runScripts } from '../overflow-list/fixtures'

interface OverflowingProps {
  value: string
  side: 'left' | 'right' | 'top' | 'bottom'
  direction?: 'ltr' | 'rtl'
  vertical?: boolean
  renderBeforeHydration?: boolean
}

const VALUES = ['a', 'b', 'c', 'd', 'e', 'f']

/** Six tabs of 120 by 30 in a positioned List that shows two of them, and an Indicator placed by one side. */
function Overflowing(props: OverflowingProps) {
  const { value, side, direction = 'ltr', vertical = false, renderBeforeHydration } = props
  return (
    <Tabs.Root
      value={value}
      orientation={vertical ? 'vertical' : 'horizontal'}
      style={{ display: 'block', direction }}
    >
      <Tabs.List
        data-testid="list"
        style={{
          display: 'flex',
          flexDirection: vertical ? 'column' : 'row',
          position: 'relative',
          overflow: 'auto',
          boxSizing: 'content-box',
          width: vertical ? '160px' : '260px',
          height: vertical ? '70px' : '60px',
          padding: '4px',
          border: '3px solid',
        }}
      >
        {VALUES.map((each) => (
          <Tabs.Tab
            key={each}
            value={each}
            data-testid={`tab-${each}`}
            style={{
              display: 'block',
              flex: 'none',
              boxSizing: 'border-box',
              width: '120px',
              height: '30px',
            }}
          >
            {each}
          </Tabs.Tab>
        ))}
        <Tabs.Indicator
          data-testid="indicator"
          renderBeforeHydration={renderBeforeHydration}
          // Vue's hydration hint: the script places the Indicator before Vue compares it.
          data-allow-mismatch=""
          style={{
            position: 'absolute',
            width: 'var(--active-tab-width)',
            height: 'var(--active-tab-height)',
            [side]: `var(--active-tab-${side})`,
          }}
        />
      </Tabs.List>
    </Tabs.Root>
  )
}

const CASES = [
  { side: 'left', direction: 'ltr' },
  { side: 'left', direction: 'rtl' },
  { side: 'right', direction: 'ltr' },
  { side: 'right', direction: 'rtl' },
  { side: 'top', vertical: true },
  { side: 'bottom', vertical: true },
] as const

function expectOver(scope: ParentNode, props: OverflowingProps) {
  const find = (id: string) => scope.querySelector(`[data-testid="${id}"]`) as HTMLElement
  const list = find('list')
  if (props.vertical) expect(list.scrollHeight).toBeGreaterThan(list.clientHeight)
  else expect(list.scrollWidth).toBeGreaterThan(list.clientWidth)
  const own = find('indicator').getBoundingClientRect()
  const tab = find(`tab-${props.value}`).getBoundingClientRect()
  const [start, end] = props.vertical ? (['top', 'bottom'] as const) : (['left', 'right'] as const)
  expect(find('indicator')).not.toHaveAttribute('hidden')
  expect(Math.abs(own[start] - tab[start])).toBeLessThan(1)
  expect(Math.abs(own[end] - tab[end])).toBeLessThan(1)
}

describe.skipIf(isJSDOM)('<Tabs.Indicator /> in a List that overflows', () => {
  const { render, renderToString } = createRenderer()

  it.each(CASES)('is over the active Tab, placed by its side: %o', async (row) => {
    const { setProps } = await render(<Overflowing {...row} value="a" />)
    await settle()
    await frames(2)
    expectOver(document, { ...row, value: 'a' })

    screen.getByTestId('list').scrollTop = 40
    screen.getByTestId('list').scrollLeft = 'direction' in row && row.direction === 'rtl' ? -90 : 90
    await setProps({ value: 'e' })
    await settle()
    await frames(2)

    expectOver(document, { ...row, value: 'e' })
  })

  describe('before hydration', () => {
    it.each(CASES)('is over the active Tab, placed by its side: %o', async (row) => {
      const { container, hydrate } = await renderToString(
        <Overflowing {...row} value="e" renderBeforeHydration />,
      )

      runScripts(container)

      expectOver(container, { ...row, value: 'e' })

      await act(async () => {
        await hydrate()
      })
      await settle()
      await frames(2)

      expectOver(document, { ...row, value: 'e' })
    })
  })
})
