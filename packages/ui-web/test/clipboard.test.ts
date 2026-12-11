import { afterEach, describe, expect, it } from 'vitest'
import '../src/clipboard/index'

const tick = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

function mount(trigger: string) {
  const container = document.createElement('div')
  container.innerHTML = `<hamur-clipboard value="npm create vite@latest">
    <hamur-clipboard-value></hamur-clipboard-value>
    <hamur-clipboard-trigger>${trigger}</hamur-clipboard-trigger>
  </hamur-clipboard>`
  document.body.append(container)
  return container
}

describe('Clipboard', () => {
  it('shows the value attribute in its Value', async () => {
    const container = mount('<button type="button">Copy</button>')
    await tick()
    expect(container.querySelector('hamur-clipboard-value')!.textContent).toBe(
      'npm create vite@latest',
    )
  })

  it('keeps the aria-label of the button its Trigger wraps', async () => {
    const container = mount('<button type="button" aria-label="Copy the command"></button>')
    await tick()
    expect(container.querySelector('button')!.getAttribute('aria-label')).toBe('Copy the command')
  })

  it('names a Trigger with no text and no label "Copy"', async () => {
    const container = mount('<button type="button"></button>')
    await tick()
    expect(container.querySelector('button')!.getAttribute('aria-label')).toBe('Copy')
  })
})
