import { render } from '@solidjs/testing-library'
import { Toggle } from '../src/toggle'
import { ToggleGroup } from '../src/toggle-group'

describe('ToggleGroup', () => {
  // Upstream reads `tabIndex` from the props handed to `render`; Solid's are written as the
  // attributes they become, so the same prop is `tabindex`.
  it('hands the composite props to the render function of a grouped Toggle', () => {
    const renderSpy = vi.fn()
    render(() => (
      <ToggleGroup defaultValue={['left']}>
        <Toggle
          value="left"
          render={(props) => {
            renderSpy(props)
            return <button type="button" {...props} />
          }}
        />
      </ToggleGroup>
    ))
    expect(renderSpy.mock.lastCall?.[0]).toHaveProperty('tabindex', 0)
  })
})
