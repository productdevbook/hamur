import { describe, expect, it } from 'vitest'
import { createRenderer } from '#test-utils'
import { Search, clear, icon, input } from './fixtures'

/**
 * SearchField.Icon: an `aria-hidden` `span`, mounted while the field is empty and filled, with the
 * Root's `disabled` and `loading` as data attributes and `render` for an `svg`. Decision 26 and the
 * Neutral test suite section (group 12) of `docs/design/log/search-field.md`.
 */
describe('<SearchField.Icon />', () => {
  const { render } = createRenderer()

  it('renders an aria-hidden span mounted while empty and while filled', async () => {
    const { user } = await render(<Search />)
    expect(icon().tagName).toBe('SPAN')
    expect(icon()).toHaveAttribute('aria-hidden', 'true')
    await user.click(input())
    await user.keyboard('cats')
    expect(clear()).toHaveAttribute('data-visible')
    expect(icon()).toHaveAttribute('aria-hidden', 'true')
  })

  it.each([
    { name: 'data-disabled', rootProps: { disabled: true }, attribute: 'data-disabled' },
    { name: 'data-loading', rootProps: { loading: true }, attribute: 'data-loading' },
  ])('sets $name from the Root', async ({ rootProps, attribute }) => {
    const { setProps } = await render(<Search />)
    expect(icon()).not.toHaveAttribute(attribute)
    await setProps({ rootProps })
    expect(icon()).toHaveAttribute(attribute)
  })

  it('renders the element render gives, still aria-hidden', async () => {
    await render(<Search iconProps={{ render: <svg /> }} />)
    expect(icon().tagName.toLowerCase()).toBe('svg')
    expect(icon()).toHaveAttribute('aria-hidden', 'true')
  })
})
