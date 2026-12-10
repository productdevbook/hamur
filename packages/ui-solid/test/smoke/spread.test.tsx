import { createSignal, flush } from 'solid-js'
import type { Component } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { takeDiagnostics } from '../diagnostics'

// BN-195 question 5: what does a spread props object rebind or overwrite?

describe('spread props', () => {
  const Button: Component<ComponentProps<'button'>> = (props) => <button {...props}>x</button>
  const Input: Component<ComponentProps<'input'>> = (props) => <input {...props} />

  it('rebinds a changed handler, and keeps it when an unrelated prop changes', () => {
    const log: string[] = []
    const [handler, setHandler] = createSignal({ run: () => log.push('first') })
    const [label, setLabel] = createSignal('a')
    const view = render(() => <Button onClick={handler().run} aria-label={label()} />)
    const button = view.container.querySelector('button')!

    button.click()
    setHandler({ run: () => log.push('second') })
    flush()
    button.click()
    setLabel('b')
    flush()
    button.click()

    expect(log).toEqual(['first', 'second', 'second'])
    expect(button.getAttribute('aria-label')).toBe('b')
  })

  it('does not rebind a handler that is bound without a spread', () => {
    const log: string[] = []
    const [handler, setHandler] = createSignal({ run: () => log.push('first') })
    const view = render(() => <button onClick={handler().run}>x</button>)
    const button = view.container.querySelector('button')!

    setHandler({ run: () => log.push('second') })
    flush()
    button.click()

    expect(log).toEqual(['first'])
    expect(takeDiagnostics().map((event) => event.code)).toContain('STRICT_READ_UNTRACKED')
  })

  it('overwrites the text a user typed when an unrelated prop changes, and reports it', () => {
    const [label, setLabel] = createSignal('a')
    const view = render(() => <Input value="initial" data-label={label()} />)
    const input = view.container.querySelector('input')!
    input.value = 'typed'

    setLabel('b')
    flush()

    expect(input.getAttribute('data-label')).toBe('b')
    expect(input.value).toBe('initial')
    expect(takeDiagnostics().map((event) => event.code)).toEqual(['UNCOMMITTED_INPUT_OVERWRITTEN'])
  })

  it('keeps the typed text when the spread leaves value out', () => {
    const [label, setLabel] = createSignal('a')
    const view = render(() => <Input defaultValue="initial" data-label={label()} />)
    const input = view.container.querySelector('input')!
    input.value = 'typed'

    setLabel('b')
    flush()

    expect(input.getAttribute('data-label')).toBe('b')
    expect(input.value).toBe('typed')
  })

  it('keeps the typed text in an input that is not spread', () => {
    const [label, setLabel] = createSignal('a')
    const view = render(() => <input value="initial" data-label={label()} />)
    const input = view.container.querySelector('input')!
    input.value = 'typed'

    setLabel('b')
    flush()

    expect(input.getAttribute('data-label')).toBe('b')
    expect(input.value).toBe('typed')
  })
})
