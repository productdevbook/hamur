import { flushSync, mount, tick, unmount } from 'svelte'
import { describe, expect, it } from 'vitest'
import TokenFieldFixture from './fixtures/TokenFieldFixture.svelte'

async function settle() {
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 30))
  await tick()
}

describe('TokenField idioms', () => {
  it('writes the content once, submits it and keeps the token on a change', async () => {
    const actionsRef: { current: any } = { current: null }
    const container = document.createElement('div')
    document.body.append(container)
    const app = mount(TokenFieldFixture, { target: container, props: { actionsRef } })
    flushSync()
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
    unmount(app)
    container.remove()
  })
})
