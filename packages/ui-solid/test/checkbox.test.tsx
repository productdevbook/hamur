import { flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { Checkbox } from '../src/checkbox'
import { enableReactivityDiagnostics, takeReactivityDiagnostics } from './diagnostics'

// Upstream's Indicator conformance tests wrap the part in `CheckboxRootContext.Provider`, a React
// context the neutral layer cannot express. The same checks run here inside a real root.
describe('Checkbox.Indicator', () => {
  it('forwards props, class, style and the ref to the default element', () => {
    let ref: HTMLElement | null = null
    const { container } = render(() => (
      <Checkbox.Root defaultChecked>
        <Checkbox.Indicator
          data-testid="indicator"
          class="indicator"
          style={{ color: 'red' }}
          ref={(element: HTMLElement | null) => {
            ref = element
          }}
        />
      </Checkbox.Root>
    ))
    const indicator = container.querySelector('[data-testid="indicator"]') as HTMLElement
    expect(indicator.tagName).toBe('SPAN')
    expect(indicator.className).toBe('indicator')
    expect(indicator.style.color).toBe('red')
    expect(indicator?.hasAttribute('data-checked')).toBe(true)
    expect(ref).toBe(indicator)
  })

  it('renders through a render function and merges className', () => {
    const { container } = render(() => (
      <Checkbox.Root defaultChecked>
        <Checkbox.Indicator
          className={(state) => (state.checked ? 'on' : 'off')}
          render={(props) => <b {...props} data-testid="custom" class={`${props.class} extra`} />}
        />
      </Checkbox.Root>
    ))
    const custom = container.querySelector('[data-testid="custom"]') as HTMLElement
    expect(custom.tagName).toBe('B')
    expect(custom.className).toBe('on extra')
  })

  it('unmounts when unticked and stays with keepMounted', () => {
    const { container } = render(() => (
      <Checkbox.Root>
        <Checkbox.Indicator data-testid="plain" />
        <Checkbox.Indicator data-testid="kept" keepMounted />
      </Checkbox.Root>
    ))
    expect(container.querySelector('[data-testid="plain"]')).toBe(null)
    const kept = container.querySelector('[data-testid="kept"]') as HTMLElement
    expect(kept?.hasAttribute('data-unchecked')).toBe(true)

    const root = container.querySelector('[role="checkbox"]') as HTMLElement
    root.click()
    flush()
    expect(container.querySelector('[data-testid="plain"]')?.hasAttribute('data-checked')).toBe(
      true,
    )
    expect(kept?.hasAttribute('data-checked')).toBe(true)
  })

  // BN-267: the transition copied `open` into `mounted` from an effect, a flush late.
  it('mounts with the starting style in the flush of the change and logs no reactivity diagnostic', async () => {
    enableReactivityDiagnostics()
    const { container } = render(() => (
      <Checkbox.Root>
        <Checkbox.Indicator data-testid="indicator" />
      </Checkbox.Root>
    ))
    flush()
    const root = container.querySelector('[role="checkbox"]') as HTMLElement
    const indicator = () => container.querySelector('[data-testid="indicator"]')
    expect(indicator()).toBe(null)

    root.click()
    flush()
    expect(indicator()?.hasAttribute('data-starting-style')).toBe(true)

    root.click()
    flush()
    if (typeof Element.prototype.getAnimations === 'function') {
      // A browser waits a frame for the exit animations.
      expect(indicator()?.hasAttribute('data-ending-style')).toBe(true)
      for (let i = 0; i < 50 && indicator(); i += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10))
        flush()
      }
    }
    // jsdom has no Web Animations API: nothing to wait for.
    expect(indicator()).toBe(null)
    expect(takeReactivityDiagnostics()).toEqual([])
  })

  it('reads indeterminate as the state of the indicator', () => {
    const { container } = render(() => (
      <Checkbox.Root indeterminate>
        <Checkbox.Indicator data-testid="indicator" />
      </Checkbox.Root>
    ))
    const indicator = container.querySelector('[data-testid="indicator"]') as HTMLElement
    expect(indicator?.hasAttribute('data-indeterminate')).toBe(true)
    expect(indicator?.hasAttribute('data-checked')).toBe(false)
  })

  it('throws upstream text outside Checkbox.Root', () => {
    expect(() => render(() => <Checkbox.Indicator />)).toThrow(
      'Base UI: CheckboxRootContext is missing. Checkbox parts must be placed within <Checkbox.Root>.',
    )
  })
})

async function pressEnter(checkbox: HTMLElement) {
  checkbox.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
  )
  await Promise.resolve()
  await Promise.resolve()
}

// Upstream's Enter tests (Chromium only) read `event.nativeEvent.submitter` of a `<form onSubmit>`,
// and Solid hands the handler the browser's event. The assertions are the same on that event.
describe('Checkbox.Root Enter key', () => {
  it('submits the form through its default submitter without ticking', async () => {
    const onSubmit = vi.fn((event: SubmitEvent & { currentTarget: HTMLFormElement }) => {
      event.preventDefault()
      return {
        value: new FormData(event.currentTarget).get('test-checkbox'),
        submitter: event.submitter,
      }
    })
    const onSubmitClick = vi.fn()
    const { container } = render(() => (
      <form onSubmit={onSubmit}>
        <Checkbox.Root name="test-checkbox" />
        <button type="submit" onClick={onSubmitClick}>
          Submit
        </button>
      </form>
    ))
    const checkbox = container.querySelector('[role="checkbox"]') as HTMLElement
    await pressEnter(checkbox)

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.results.at(-1)?.value.value).toBe(null)
    expect(onSubmit.mock.results.at(-1)?.value.submitter).toBe(container.querySelector('button'))
    expect(onSubmitClick).toHaveBeenCalledTimes(1)
    expect(checkbox?.getAttribute('aria-checked')).toBe('false')
  })

  it('submits when readOnly', async () => {
    const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault())
    const { container } = render(() => (
      <form onSubmit={onSubmit}>
        <Checkbox.Root name="test-checkbox" readOnly />
        <button type="submit">Submit</button>
      </form>
    ))
    await pressEnter(container.querySelector('[role="checkbox"]') as HTMLElement)
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('does not submit when an ancestor prevents default', async () => {
    const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault())
    const { container } = render(() => (
      <form onSubmit={onSubmit} onKeyDown={(event) => event.preventDefault()}>
        <Checkbox.Root name="test-checkbox" />
        <button type="submit">Submit</button>
      </form>
    ))
    await pressEnter(container.querySelector('[role="checkbox"]') as HTMLElement)
    expect(onSubmit).toHaveBeenCalledTimes(0)
  })

  it('does not submit when the consumer prevents default', async () => {
    const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault())
    const { container } = render(() => (
      <form onSubmit={onSubmit}>
        <Checkbox.Root name="test-checkbox" onKeyDown={(event) => event.preventDefault()} />
        <button type="submit">Submit</button>
      </form>
    ))
    await pressEnter(container.querySelector('[role="checkbox"]') as HTMLElement)
    expect(onSubmit).toHaveBeenCalledTimes(0)
  })
})
