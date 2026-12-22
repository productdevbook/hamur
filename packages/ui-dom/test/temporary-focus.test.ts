// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { focusTemporarily } from '../src/temporary-focus'

const add = (html: string) => {
  document.body.innerHTML = html
  return document.body.firstElementChild as HTMLElement
}

describe('focusTemporarily', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('focuses what cannot take focus, with a `tabindex` until it loses it', () => {
    const heading = add('<h2>Install</h2><button>Next</button>')
    expect(focusTemporarily(heading)).toBe(true)
    expect(document.activeElement).toBe(heading)
    expect(heading.getAttribute('tabindex')).toBe('-1')
    document.querySelector('button')!.focus()
    expect(heading.hasAttribute('tabindex')).toBe(false)
  })

  it('leaves the `tabindex` of what can take focus', () => {
    expect(focusTemporarily(add('<button>Go</button>'))).toBe(true)
    expect(document.activeElement!.hasAttribute('tabindex')).toBe(false)
    const own = add('<h2 tabindex="0">Install</h2>')
    expect(focusTemporarily(own)).toBe(true)
    own.blur()
    expect(own.getAttribute('tabindex')).toBe('0')
  })

  it('leaves nothing on what cannot take focus even so', () => {
    const button = add('<button disabled>Go</button>')
    expect(focusTemporarily(button)).toBe(false)
    expect(button.hasAttribute('tabindex')).toBe(false)
  })
})
