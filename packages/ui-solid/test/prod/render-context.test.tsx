import { flush } from 'solid-js'
import { render } from '@solidjs/web'
import { OverflowList } from '../../src/overflow-list'
import { Toolbar } from '../../src/toolbar'

const settle = async () => {
  flush()
  await Promise.resolve()
  await new Promise((resolve) => setTimeout(resolve, 20))
  flush()
}

describe('a part rendered by a component that gives its children a context, in production builds', () => {
  it('lets the Indicator of a Toolbar.Root rendering an OverflowList.Root find the Root', async () => {
    const container = document.body.appendChild(document.createElement('div'))
    const dispose = render(
      () => (
        <Toolbar.Root
          render={(props: Record<string, unknown>) => (
            <OverflowList.Root maxVisibleItems={1} {...props} />
          )}
        >
          <OverflowList.Item value="a">a</OverflowList.Item>
          <OverflowList.Item value="b">b</OverflowList.Item>
          <OverflowList.Indicator data-testid="indicator">more</OverflowList.Indicator>
        </Toolbar.Root>
      ),
      container,
    )
    await settle()
    const count = container
      .querySelector('[data-testid="indicator"]')
      ?.getAttribute('data-hidden-count')
    dispose()
    expect(count).toBe('1')
  })
})
