import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { CSPProvider, useCSPContext } from '../src/csp-provider'

// Upstream's CSPProvider tests render ScrollArea and Select, which have no Solid port yet
// (`dependsOnUnportedComponent`); these check the provider and the hook directly.
function CSPProbe() {
  const csp = useCSPContext()
  return <span data-nonce={csp().nonce} data-disabled={String(csp().disableStyleElements)} />
}

describe('CSPProvider', () => {
  it('gives the default configuration without a provider', () => {
    const { container } = render(() => <CSPProbe />)
    const probe = container.querySelector('span')!
    expect(probe.hasAttribute('data-nonce')).toBe(false)
    expect(probe.getAttribute('data-disabled')).toBe('false')
  })

  it('provides the nonce and disableStyleElements, and follows their changes', () => {
    const [nonce, setNonce] = createSignal('a')
    const { container } = render(() => (
      <CSPProvider nonce={nonce()} disableStyleElements>
        <CSPProbe />
      </CSPProvider>
    ))
    const probe = container.querySelector('span')!
    expect(probe.getAttribute('data-nonce')).toBe('a')
    expect(probe.getAttribute('data-disabled')).toBe('true')
    setNonce('b')
    flush()
    expect(probe.getAttribute('data-nonce')).toBe('b')
  })

  it('renders no element of its own', () => {
    const { container } = render(() => (
      <CSPProvider nonce="a">
        <CSPProbe />
      </CSPProvider>
    ))
    expect(container.innerHTML).toBe('<span data-nonce="a" data-disabled="false"></span>')
  })

  it('follows disableStyleElements', () => {
    const [disabled, setDisabled] = createSignal(false)
    const { container } = render(() => (
      <CSPProvider disableStyleElements={disabled()}>
        <CSPProbe />
      </CSPProvider>
    ))
    const probe = container.querySelector('span')!
    expect(probe.getAttribute('data-disabled')).toBe('false')
    setDisabled(true)
    flush()
    expect(probe.getAttribute('data-disabled')).toBe('true')
  })

  it('replaces the configuration of an outer provider as a whole', () => {
    const { container } = render(() => (
      <CSPProvider nonce="outer" disableStyleElements>
        <CSPProvider>
          <CSPProbe />
        </CSPProvider>
      </CSPProvider>
    ))
    const probe = container.querySelector('span')!
    expect(probe.hasAttribute('data-nonce')).toBe(false)
    expect(probe.getAttribute('data-disabled')).toBe('false')
  })
})
