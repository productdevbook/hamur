/**
 * The layer's `renderToString` and `hydrate` (BN-247): the server copy of the layer renders
 * neutral JSX with the server build of `@solidjs/web`, and `hydrate()` adopts that markup with
 * the client parts.
 */
import * as React from 'react'
import { screen } from '@mui/internal-test-utils'
import { createRenderer } from '#test-utils'
import { Progress } from '@base-ui/react/progress'

function Counter() {
  const [count, setCount] = React.useState(0)
  return (
    <button type="button" onClick={() => setCount((value) => value + 1)}>
      {count}
    </button>
  )
}

describe('renderToString', () => {
  const { renderToString } = createRenderer()

  it('renders parts and test components on the server with hydration keys', () => {
    const { container } = renderToString(
      <div>
        <Counter />
        <Progress.Root value={30}>
          <Progress.Track>
            <Progress.Indicator />
          </Progress.Track>
        </Progress.Root>
      </div>,
    )
    expect(container.querySelector('button')!.textContent).toBe('0')
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '30')
    // Solid's server output: every element carries its hydration key.
    expect(container.querySelector('[role="progressbar"]')).toHaveAttribute('_hk')
  })

  it('adopts the server nodes when it hydrates and leaves the markup as it was', async () => {
    const { container, hydrate } = renderToString(
      <div>
        <Counter />
        <Progress.Root value={30}>
          <Progress.Track />
        </Progress.Root>
      </div>,
    )
    const html = container.innerHTML
    const button = container.querySelector('button')!
    const progress = screen.getByRole('progressbar')

    const { user } = await hydrate()
    expect(container.innerHTML).toBe(html)
    expect(container.querySelector('button')).toBe(button)
    expect(screen.getByRole('progressbar')).toBe(progress)

    await user.click(button)
    expect(button.textContent).toBe('1')
  })

  it('fails the hydration of markup the client tree does not match', async () => {
    const { container, hydrate } = renderToString(
      <div>
        <Counter />
      </div>,
    )
    // Markup another tree rendered: the client finds no node for its keys.
    container.innerHTML = '<p>other</p>'
    await expect(hydrate()).rejects.toThrow(/hydration/i)
  })
})
