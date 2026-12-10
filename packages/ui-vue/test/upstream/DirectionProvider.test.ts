import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { DirectionProvider, useDirection } from '../../src/direction-provider'
import type { TextDirection } from '../../src/direction-provider'
import { render, screen } from './helpers'

// Upstream's tests, with Vue's `useDirection()` returning a ref (the layer's shim unwraps it).
const DirectionProbe = defineComponent({
  setup() {
    const direction = useDirection()
    return () => h('span', { 'data-testid': 'direction' }, direction.value)
  },
})

function DirectionProviderTest(props: { direction?: TextDirection }) {
  return h(DirectionProvider, { direction: props.direction }, () => h(DirectionProbe))
}

describe('<DirectionProvider />', () => {
  it('defaults useDirection to ltr outside a provider', async () => {
    await render(() => h(DirectionProbe))

    expect(screen.getByTestId('direction')).toHaveTextContent('ltr')
  })

  it('provides the configured direction to descendants', async () => {
    const { setProps } = await render(DirectionProviderTest, {
      direction: 'rtl' as TextDirection | undefined,
    })

    expect(screen.getByTestId('direction')).toHaveTextContent('rtl')

    await setProps({ direction: 'ltr' })

    expect(screen.getByTestId('direction')).toHaveTextContent('ltr')
  })

  it('falls back to ltr when the direction is removed', async () => {
    const { setProps } = await render(DirectionProviderTest, {
      direction: 'rtl' as TextDirection | undefined,
    })

    await setProps({ direction: undefined })

    expect(screen.getByTestId('direction')).toHaveTextContent('ltr')
  })

  it('lets an inner provider replace the outer direction, also one that sets none', async () => {
    await render(() =>
      h(DirectionProvider, { direction: 'rtl' }, () => [
        h(DirectionProbe),
        h(DirectionProvider, null, () => h(DirectionProbe)),
      ]),
    )

    const [outer, inner] = screen.getAllByTestId('direction')
    expect(outer).toHaveTextContent('rtl')
    expect(inner).toHaveTextContent('ltr')
  })
})
