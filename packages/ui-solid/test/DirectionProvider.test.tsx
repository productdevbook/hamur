import { createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { CSPProvider } from '../src/csp-provider'
import { Collapsible } from '../src/collapsible'
import { DirectionProvider, useDirection } from '../src/direction-provider'

function DirectionProbe() {
  const direction = useDirection()
  return <span data-direction={direction()} />
}

const collapsible = () => (
  <Collapsible.Root defaultOpen>
    <Collapsible.Trigger>Open</Collapsible.Trigger>
    <Collapsible.Panel keepMounted>Panel</Collapsible.Panel>
  </Collapsible.Root>
)
const index = (ui: () => JSX.Element) =>
  Number(
    /-(\d+)-panel$/.exec(
      render(ui).container.querySelector('button')!.getAttribute('aria-controls')!,
    )![1],
  )

describe('DirectionProvider', () => {
  it('replaces the direction of an outer provider, also when its own is not set', () => {
    const { container } = render(() => (
      <DirectionProvider direction="rtl">
        <DirectionProvider>
          <DirectionProbe />
        </DirectionProvider>
      </DirectionProvider>
    ))
    expect(container.querySelector('span')!.getAttribute('data-direction')).toBe('ltr')
  })

  it('reads ltr without a provider and when its own direction is not set', () => {
    const { container } = render(() => (
      <>
        <DirectionProbe />
        <DirectionProvider>
          <DirectionProbe />
        </DirectionProvider>
      </>
    ))
    const probes = [...container.querySelectorAll('span')]
    expect(probes.map((probe) => probe.getAttribute('data-direction'))).toEqual(['ltr', 'ltr'])
  })

  it('provides rtl and follows its changes, without an element of its own', () => {
    const [direction, setDirection] = createSignal<'ltr' | 'rtl'>('rtl')
    const { container } = render(() => (
      <DirectionProvider direction={direction()}>
        <DirectionProbe />
      </DirectionProvider>
    ))
    expect(container.innerHTML).toBe('<span data-direction="rtl"></span>')
    setDirection('ltr')
    flush()
    expect(container.querySelector('span')!.getAttribute('data-direction')).toBe('ltr')
  })

  it('does not take an id of the tree below it', () => {
    const first = index(collapsible)
    const second = index(collapsible)
    const third = index(() => (
      <DirectionProvider direction="rtl">
        <CSPProvider nonce="a">{collapsible()}</CSPProvider>
      </DirectionProvider>
    ))
    expect(third - second).toBe(second - first)
  })
})
