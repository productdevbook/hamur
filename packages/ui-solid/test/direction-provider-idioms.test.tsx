import { describe, expect, it } from 'vitest'
import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { CSPProvider } from '../src/csp-provider'
import { DirectionProvider } from '../src/direction-provider'
import { Probe } from './fixtures/hydrate/idioms/Probe'

const read = (container: HTMLElement) => {
  const span = container.querySelector('span')!
  return {
    direction: span.getAttribute('data-direction'),
    nonce: span.getAttribute('data-nonce'),
    disabled: span.getAttribute('data-disabled'),
  }
}

describe('DirectionProvider and CSPProvider idioms', () => {
  it('reads ltr, no nonce and style elements on without a provider', () => {
    const { container } = render(() => <Probe />)
    expect(read(container)).toEqual({ direction: 'ltr', nonce: null, disabled: 'false' })
  })

  it('reads ltr and style elements on from providers that set nothing', () => {
    const { container } = render(() => (
      <DirectionProvider>
        <CSPProvider>
          <Probe />
        </CSPProvider>
      </DirectionProvider>
    ))
    expect(read(container)).toEqual({ direction: 'ltr', nonce: null, disabled: 'false' })
  })

  it('reads direction, nonce and disableStyleElements through the hooks', () => {
    const { container } = render(() => (
      <DirectionProvider direction="rtl">
        <CSPProvider nonce="abc" disableStyleElements>
          <Probe />
        </CSPProvider>
      </DirectionProvider>
    ))
    expect(read(container)).toEqual({ direction: 'rtl', nonce: 'abc', disabled: 'true' })
  })

  it('renders no element of its own', () => {
    const { container } = render(() => (
      <DirectionProvider direction="rtl">
        <CSPProvider nonce="abc">text</CSPProvider>
      </DirectionProvider>
    ))
    expect(container.innerHTML).toBe('text')
  })

  it('lets an inner provider that sets nothing replace the outer value as a whole', () => {
    const { container } = render(() => (
      <DirectionProvider direction="rtl">
        <CSPProvider nonce="outer" disableStyleElements>
          <DirectionProvider>
            <CSPProvider>
              <Probe />
            </CSPProvider>
          </DirectionProvider>
        </CSPProvider>
      </DirectionProvider>
    ))
    expect(read(container)).toEqual({ direction: 'ltr', nonce: null, disabled: 'false' })
  })

  it('lets an inner provider with values replace the outer ones', () => {
    const { container } = render(() => (
      <DirectionProvider direction="ltr">
        <CSPProvider nonce="outer">
          <DirectionProvider direction="rtl">
            <CSPProvider nonce="inner" disableStyleElements>
              <Probe />
            </CSPProvider>
          </DirectionProvider>
        </CSPProvider>
      </DirectionProvider>
    ))
    expect(read(container)).toEqual({ direction: 'rtl', nonce: 'inner', disabled: 'true' })
  })

  it('carries a change of direction, nonce and disableStyleElements to the reader', () => {
    const [direction, setDirection] = createSignal<'ltr' | 'rtl'>('ltr')
    const [nonce, setNonce] = createSignal('a')
    const [disabled, setDisabled] = createSignal(false)
    const { container } = render(() => (
      <DirectionProvider direction={direction()}>
        <CSPProvider nonce={nonce()} disableStyleElements={disabled()}>
          <Probe />
        </CSPProvider>
      </DirectionProvider>
    ))
    expect(read(container)).toEqual({ direction: 'ltr', nonce: 'a', disabled: 'false' })
    setDirection('rtl')
    flush()
    expect(read(container)).toEqual({ direction: 'rtl', nonce: 'a', disabled: 'false' })
    setNonce('b')
    flush()
    expect(read(container)).toEqual({ direction: 'rtl', nonce: 'b', disabled: 'false' })
    setDisabled(true)
    flush()
    expect(read(container)).toEqual({ direction: 'rtl', nonce: 'b', disabled: 'true' })
  })
})
