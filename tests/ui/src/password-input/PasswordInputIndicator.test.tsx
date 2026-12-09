import { describe, expect, it } from 'vitest'
import { createRenderer } from '#test-utils'
import { Password, indicator, toggle } from './fixtures'

/**
 * PasswordInput.Indicator: a `span`, `aria-hidden`, mounted while hidden and while revealed, with
 * `data-visible` while revealed, and `render` (an `svg`). Decision 21 and
 * the Neutral test suite section (group 10) of `docs/design/log/password-input.md`.
 */
describe('<PasswordInput.Indicator />', () => {
  const { render } = createRenderer()

  it('renders an aria-hidden span', async () => {
    await render(<Password />)
    expect(indicator().tagName).toBe('SPAN')
    expect(indicator()).toHaveAttribute('aria-hidden', 'true')
    expect(toggle()).toContainElement(indicator())
  })

  it('stays mounted in both states, with data-visible only while revealed', async () => {
    const { user } = await render(<Password />)
    const element = indicator()
    expect(element).not.toHaveAttribute('data-visible')
    await user.click(toggle())
    expect(indicator()).toBe(element)
    expect(element).toHaveAttribute('data-visible')
    expect(element).toHaveAttribute('aria-hidden', 'true')
    await user.click(toggle())
    expect(indicator()).toBe(element)
    expect(element).not.toHaveAttribute('data-visible')
  })

  it('renders the element render gives, an svg included', async () => {
    await render(<Password indicatorProps={{ render: <svg /> }} />)
    expect(indicator().tagName.toLowerCase()).toBe('svg')
    expect(indicator()).toHaveAttribute('aria-hidden', 'true')
  })
})
