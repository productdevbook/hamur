import { flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { TokenField } from '../src/token-field'

const settle = async () => {
  flush()
  await new Promise((resolve) => setTimeout(resolve, 30))
  flush()
}

describe('TokenField idioms', () => {
  it('writes the content once, submits it and keeps the token on a change', async () => {
    const actionsRef: { current: any } = { current: null }
    const { container } = render(() => (
      <form>
        <TokenField.Root
          name="message"
          defaultValue={[
            { type: 'text', text: 'Ask ' },
            { type: 'token', text: '@Alice' },
          ]}
          actionsRef={actionsRef}
        >
          <TokenField.Input aria-label="Message" />
        </TokenField.Root>
      </form>
    ))
    await settle()
    const token = container.querySelector('[data-token]')!
    const textarea = container.querySelector('textarea')!
    expect(token.textContent).toBe('@Alice')
    expect(textarea.value).toBe('Ask @Alice')
    expect(container.querySelectorAll('[aria-live="polite"]')).toHaveLength(1)
    expect(container.querySelectorAll('[aria-live="assertive"]')).toHaveLength(1)
    actionsRef.current.insertText(' now')
    await settle()
    expect(textarea.value).toContain(' now')
    expect(container.querySelector('[data-token]')).toBe(token)
    expect(new FormData(container.querySelector('form')!).get('message')).toBe(textarea.value)
  })
})
