import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { RatingDisplay } from '@base-ui/react/rating-display'
import { createRenderer } from '#test-utils'
import { screen } from '@mui/internal-test-utils'

/**
 * The behavior tests of RatingDisplay. Upstream has no RatingDisplay, so this file is the spec
 * (`docs/design/log/rating.md` row 12, on top of section 5 of `rating-research.md`): it is written
 * once in the neutral form and runs on every adapter and on the React mirror.
 */

function Display(props: { rootProps?: Record<string, any> }) {
  const { rootProps = {} } = props
  const max: number = rootProps.max ?? 5
  return (
    <div>
      <button type="button">before</button>
      <RatingDisplay.Root value={4.3} data-testid="root" {...rootProps}>
        {Array.from({ length: max }, (_, index) => (
          <RatingDisplay.Item key={index + 1} index={index + 1} data-testid={`star-${index + 1}`}>
            ★
          </RatingDisplay.Item>
        ))}
      </RatingDisplay.Root>
      <button type="button">after</button>
    </div>
  )
}

const root = () => screen.getByTestId('root')
const stars = () => Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="star-"]'))
const fills = () => stars().map((element) => element.getAttribute('data-fill'))
const fillVariables = () =>
  stars().map((element) => element.style.getPropertyValue('--rating-item-fill'))

describe('<RatingDisplay />', () => {
  const { render } = createRenderer()

  it('renders an img named "Rated {value} out of {max}"', async () => {
    await render(<Display />)
    expect(screen.getByRole('img', { name: 'Rated 4.3 out of 5' })).toBe(root())
  })

  it('fills each star from the value: full, partial at 30%, empty', async () => {
    await render(<Display rootProps={{ value: 3.3 }} />)
    expect(fills()).toEqual(['full', 'full', 'full', 'partial', 'empty'])
    expect(fillVariables()).toEqual(['100%', '100%', '100%', '30%', '0%'])
  })

  it('follows a new value', async () => {
    const { setProps } = await render(<Display rootProps={{ value: 1 }} />)
    expect(fills()).toEqual(['full', 'empty', 'empty', 'empty', 'empty'])
    await setProps({ rootProps: { value: 4.5 } })
    expect(fills()).toEqual(['full', 'full', 'full', 'full', 'partial'])
    expect(fillVariables()[4]).toBe('50%')
    expect(root()).toHaveAttribute('aria-label', 'Rated 4.5 out of 5')
  })

  it('uses max for the name and the stars', async () => {
    await render(<Display rootProps={{ value: 7.5, max: 10 }} />)
    expect(root()).toHaveAttribute('aria-label', 'Rated 7.5 out of 10')
    expect(fills()).toEqual([
      'full',
      'full',
      'full',
      'full',
      'full',
      'full',
      'full',
      'partial',
      'empty',
      'empty',
    ])
  })

  it.each([
    { name: 'above max to max', value: 7, label: 'Rated 5 out of 5', fill: 'full' },
    { name: 'below 0 to 0', value: -2, label: 'Rated 0 out of 5', fill: 'empty' },
  ])('clamps a value $name', async ({ value, label, fill }) => {
    await render(<Display rootProps={{ value }} />)
    expect(root()).toHaveAttribute('aria-label', label)
    expect(fills()).toEqual([fill, fill, fill, fill, fill])
  })

  it('is not focusable and has no focusable star', async () => {
    const { user } = await render(<Display />)
    expect(root()).not.toHaveAttribute('tabindex')
    for (const element of stars()) {
      expect(element).not.toHaveAttribute('tabindex')
    }
    await user.click(screen.getByText('before'))
    await user.tab()
    expect(screen.getByText('after')).toHaveFocus()
  })

  it('replaces the name with labels.root', async () => {
    await render(<Display rootProps={{ labels: { root: '{value} of {max} stars' } }} />)
    expect(screen.getByRole('img', { name: '4.3 of 5 stars' })).toBe(root())
  })

  it('formats the numbers in the name with locale', async () => {
    await render(
      <Display
        rootProps={{ locale: 'de-DE', labels: { root: 'Bewertet mit {value} von {max}' } }}
      />,
    )
    expect(root()).toHaveAttribute('aria-label', 'Bewertet mit 4,3 von 5')
  })

  it('lets aria-label win over labels', async () => {
    await render(<Display rootProps={{ 'aria-label': 'Average of 120 reviews: 4.3' }} />)
    expect(screen.getByRole('img', { name: 'Average of 120 reviews: 4.3' })).toBe(root())
  })

  it('takes its name from aria-labelledby instead of the default', async () => {
    await render(
      <div>
        <span id="average">Average 4.3</span>
        <Display rootProps={{ 'aria-labelledby': 'average' }} />
      </div>,
    )
    expect(root()).not.toHaveAttribute('aria-label')
    expect(screen.getByRole('img', { name: 'Average 4.3' })).toBe(root())
  })
})
