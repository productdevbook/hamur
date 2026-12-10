import { Component } from '@angular/core'
import { Button } from '@hamur/ui-angular/button'
import { afterEach, expect, it } from 'vitest'
import { cn } from '../../styles/utils.ts'
import { render, unmountAll } from './render.ts'

// The ui-angular project compiles and renders the Angular package, as the styled directives do.
afterEach(unmountAll)

it('renders a @hamur/ui-angular part with cn classes and data-slot', async () => {
  @Component({
    imports: [Button],
    template: `<button hamurButton data-slot="button" [class]="classes" disabled>Save</button>`,
  })
  class Host {
    classes = cn('px-2', 'px-4')
  }
  const { host } = await render(Host)
  const button = host.querySelector('button')!
  expect(button.className).toBe('px-4')
  expect(button.getAttribute('data-slot')).toBe('button')
  expect(button.hasAttribute('data-disabled')).toBe(true)
})
