import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { Separator } from '../../src/separator'
import { describeConformance } from './describeConformance'
import { render, screen } from './helpers'

describe('<Separator />', () => {
  describeConformance(
    (props) => h(Separator, props),
    () => ({ refInstanceof: window.HTMLDivElement }),
  )

  it('renders a div with the `separator` role', async () => {
    await render(() => h(Separator))
    expect(screen.getByRole('separator')).toBeVisible()
  })

  describe('prop: orientation', () => {
    it.each([{ orientation: 'horizontal' }, { orientation: 'vertical' }] as const)(
      'sets aria-orientation and data-orientation to $orientation',
      async ({ orientation }) => {
        await render(() => h(Separator, { orientation }))

        expect(screen.getByRole('separator')).toHaveAttribute('aria-orientation', orientation)
        expect(screen.getByRole('separator')).toHaveAttribute('data-orientation', orientation)
      },
    )
  })
})
