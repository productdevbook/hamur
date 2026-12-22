import { afterEach, describe, expect, it, vi } from 'vitest'
import '../src/link-card/index'

afterEach(() => {
  window.getSelection()!.removeAllRanges()
  document.body.innerHTML = ''
})

/** A wrapper element whose shadow root holds the card, with the text of the card slotted into it. */
function mountWrapper() {
  document.body.innerHTML =
    '<div id="wrapper"><p id="text">Selectable text slotted into the card.</p></div>'
  const shadow = document.querySelector('#wrapper')!.attachShadow({ mode: 'open' })
  shadow.innerHTML =
    '<hamur-link-card><hamur-link-card-link><a href="#post">Title</a></hamur-link-card-link><slot></slot></hamur-link-card>'
  const follow = vi.fn((event: Event) => event.preventDefault())
  shadow.querySelector('a')!.addEventListener('click', follow)
  const text = document.querySelector<HTMLElement>('#text')!
  return { text, follow }
}

describe('LinkCard web', () => {
  it('follows a click on slotted text, and none while that text is selected', () => {
    const { text, follow } = mountWrapper()

    window.getSelection()!.setBaseAndExtent(text.firstChild!, 0, text.firstChild!, 10)
    expect(window.getSelection()!.toString()).toBe('Selectable')
    text.click()
    expect(follow).not.toHaveBeenCalled()

    window.getSelection()!.removeAllRanges()
    text.click()
    expect(follow).toHaveBeenCalledTimes(1)
  })
})
