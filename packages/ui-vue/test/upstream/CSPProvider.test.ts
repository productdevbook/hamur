import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { CSPProvider } from '../../src/csp-provider'
import { ScrollArea } from '../../src/scroll-area'
import { Select } from '../../src/select'
import { render } from './helpers'

// Upstream's tests, on the ScrollArea and Select ports.
function queryDisableScrollbarStyle() {
  const styles = Array.from(document.querySelectorAll('style'))
  return (
    styles.find((element) => element.textContent?.includes('.base-ui-disable-scrollbar')) ?? null
  )
}

const scrollArea = () => h(ScrollArea.Root, null, () => h(ScrollArea.Viewport))

describe('<CSPProvider />', () => {
  it('does not render inline style tags when disableStyleElements is true', async () => {
    await render(() => h(CSPProvider, { disableStyleElements: true }, scrollArea))

    expect(queryDisableScrollbarStyle()).toBeNull()
  })

  it('does not render Select inline style tags when disableStyleElements is true', async () => {
    await render(() =>
      h(CSPProvider, { disableStyleElements: true }, () =>
        h(Select.Root, null, () => [
          h(Select.Trigger, null, () => h(Select.Value)),
          h(Select.Portal, null, () =>
            h(Select.Positioner, null, () =>
              h(Select.Popup, null, () => h(Select.Item, null, () => 'a')),
            ),
          ),
        ]),
      ),
    )

    expect(queryDisableScrollbarStyle()).toBeNull()
  })

  it('applies nonce to inline style tags', async () => {
    await render(() => h(CSPProvider, { nonce: 'test-nonce' }, scrollArea))

    const style = queryDisableScrollbarStyle()
    expect(style).not.toBeNull()
    expect(style).toHaveAttribute('nonce', 'test-nonce')
  })

  it('renders inline style tags by default', async () => {
    await render(scrollArea)

    const style = queryDisableScrollbarStyle()
    expect(style).not.toBeNull()
    expect(style).not.toHaveAttribute('nonce')
  })

  it('lets an inner provider replace the outer one instead of merging', async () => {
    await render(() =>
      h(CSPProvider, { nonce: 'outer', disableStyleElements: true }, () =>
        h(CSPProvider, { nonce: 'inner' }, scrollArea),
      ),
    )

    // The inner provider does not disable style elements, and does not inherit that from the outer.
    expect(queryDisableScrollbarStyle()).toHaveAttribute('nonce', 'inner')
  })

  it('follows the props of the provider', async () => {
    const { setProps } = await render(
      (props: { nonce: string; disableStyleElements: boolean }) =>
        h(CSPProvider, props, scrollArea),
      { nonce: 'first', disableStyleElements: false },
    )
    expect(queryDisableScrollbarStyle()).toHaveAttribute('nonce', 'first')

    await setProps({ nonce: 'second' })
    expect(queryDisableScrollbarStyle()).toHaveAttribute('nonce', 'second')

    await setProps({ disableStyleElements: true })
    expect(queryDisableScrollbarStyle()).toBeNull()
  })
})
