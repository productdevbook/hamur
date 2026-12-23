import { createApp, createSSRApp, h, nextTick } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TokenField } from '../src/token-field'

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  vi.restoreAllMocks()
})

const settle = async () => {
  for (let index = 0; index < 4; index += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
}
const value = [
  { type: 'text' as const, text: 'Ask ' },
  { type: 'token' as const, text: '@Alice' },
]

const render = (actionsRef: { current: any }) => () =>
  h('form', null, [
    h(TokenField.Root, { name: 'message', defaultValue: value, actionsRef }, () =>
      h(TokenField.Input, { 'aria-label': 'Message' }),
    ),
  ])

describe('TokenField idioms', () => {
  it('hydrates the server content, submits it and keeps the token on a change', async () => {
    const errors = vi.spyOn(console, 'error')
    const warnings = vi.spyOn(console, 'warn')
    const actionsRef: { current: any } = { current: null }
    const html = await renderToString(createSSRApp({ render: render(actionsRef) }))
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const textarea = container.querySelector('textarea')!
    expect(textarea.value).toBe('Ask @Alice')
    const token = container.querySelector('[data-token]')!
    const app = createSSRApp({ render: render(actionsRef) })
    app.mount(container)
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    await settle()
    expect(container.querySelector('[data-token]')).toBe(token)
    expect(container.querySelectorAll('[aria-live="polite"]')).toHaveLength(1)
    expect(container.querySelectorAll('[aria-live="assertive"]')).toHaveLength(1)
    actionsRef.current.insertText(' now')
    await settle()
    expect(textarea.value).toContain(' now')
    expect(container.querySelector('[data-token]')).toBe(token)
    expect(new FormData(container.querySelector('form')!).get('message')).toBe(textarea.value)
    expect(errors).not.toHaveBeenCalled()
    expect(warnings).not.toHaveBeenCalled()
  })

  it('renders on the client without a server', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp({ render: render({ current: null }) })
    app.mount(container)
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    await settle()
    expect(container.querySelector('[data-token]')!.textContent).toBe('@Alice')
    expect(container.querySelector('textarea')!.value).toBe('Ask @Alice')
  })
})
