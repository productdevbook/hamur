import { Component } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { TokenField } from '../src/token-field'
import { flush, render } from './helpers'

describe('TokenField idioms', () => {
  it('writes the content once, submits it and keeps the token on a change', async () => {
    const actionsRef: { current: any } = { current: null }
    @Component({
      imports: [TokenField],
      template: `<form>
        <ng-container
          hamurTokenFieldRoot
          name="message"
          [defaultValue]="value"
          [actionsRef]="actionsRef"
        >
          <div hamurTokenFieldInput aria-label="Message"></div>
        </ng-container>
      </form>`,
    })
    class Host {
      actionsRef = actionsRef
      value = [
        { type: 'text' as const, text: 'Ask ' },
        { type: 'token' as const, text: '@Alice' },
      ]
    }
    await render(Host)
    await flush()
    const token = document.querySelector('[data-token]')!
    const textarea = document.querySelector('textarea')!
    expect(token.textContent).toBe('@Alice')
    expect(textarea.value).toBe('Ask @Alice')
    expect(document.querySelectorAll('[aria-live="polite"]')).toHaveLength(1)
    expect(document.querySelectorAll('[aria-live="assertive"]')).toHaveLength(1)
    actionsRef.current.insertText(' now')
    await flush()
    expect(textarea.value).toContain(' now')
    expect(document.querySelector('[data-token]')).toBe(token)
    expect(new FormData(document.querySelector('form')!).get('message')).toBe(textarea.value)
  })
})
