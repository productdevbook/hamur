// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { focusWithTabIndex, isFocused } from '../src/temporary-focus'

const add = (html: string) => {
  document.body.innerHTML = html
  return document.body.firstElementChild as HTMLElement
}

describe('focusWithTabIndex', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('makes an element focusable until it loses the focus', () => {
    const element = add('<div></div><button></button>')
    expect(focusWithTabIndex(element)).toBe(true)
    expect(isFocused(element)).toBe(true)
    expect(element.getAttribute('tabindex')).toBe('-1')
    document.querySelector('button')!.focus()
    expect(element.hasAttribute('tabindex')).toBe(false)
  })

  it('leaves an element that takes focus as it is', () => {
    const element = add('<div tabindex="0"></div>')
    expect(focusWithTabIndex(element)).toBe(true)
    element.blur()
    expect(element.getAttribute('tabindex')).toBe('0')
  })

  it('takes the `tabindex` back from an element that cannot have focus', () => {
    const element = add('<div></div>')
    element.remove()
    expect(focusWithTabIndex(element)).toBe(false)
    expect(element.hasAttribute('tabindex')).toBe(false)
  })
})
