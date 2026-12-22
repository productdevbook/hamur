import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/splitter/index'

afterEach(() => {
  document.body.innerHTML = ''
})

function mount() {
  document.body.innerHTML =
    '<div style="width: 1010px; height: 100px">' +
    '<hamur-splitter step="40px" large-step="250px">' +
    '<hamur-splitter-panel value="a" aria-label="A"></hamur-splitter-panel>' +
    '<hamur-splitter-separator style="flex: 0 0 10px"></hamur-splitter-separator>' +
    '<hamur-splitter-panel value="b" aria-label="B"></hamur-splitter-panel>' +
    '</hamur-splitter></div>'
  const find = (name: string) => document.body.querySelector<HTMLElement>(name)!
  return {
    root: find('hamur-splitter'),
    separator: find('hamur-splitter-separator'),
    width: () => Math.round(find('hamur-splitter-panel').getBoundingClientRect().width),
  }
}

describe('Splitter step attributes', () => {
  it('moves by a length from step and large-step, and follows a changed attribute', async () => {
    const { root, separator, width } = mount()
    await expect.poll(() => separator.getAttribute('aria-valuenow')).toBe('50')
    separator.focus()
    await userEvent.keyboard('{ArrowRight}')
    await expect.poll(width).toBe(540)
    await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}')
    await expect.poll(width).toBe(290)
    root.setAttribute('step', '100px')
    await new Promise((resolve) => setTimeout(resolve))
    await userEvent.keyboard('{ArrowRight}')
    await expect.poll(width).toBe(390)
  })
})
