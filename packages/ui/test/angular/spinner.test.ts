import { afterEach, describe, expect, it } from 'vitest'
import { Spinner } from '../../angular/spinner/spinner.ts'
import { spinnerClassName } from '../../styles/spinner.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('Spinner', () => {
  itRendersParts([
    {
      name: 'Spinner',
      imports: [Spinner],
      template: `<svg uiSpinner class="mt-7"></svg>`,
      slot: 'spinner',
      tag: 'svg',
      className: spinnerClassName,
    },
  ])

  it('is a status named "Loading" that is not hidden from assistive technology', async () => {
    await renderTemplate([Spinner], `<svg uiSpinner></svg>`)
    const spinner = slot('spinner')!
    expect(spinner.namespaceURI).toBe('http://www.w3.org/2000/svg')
    expect(spinner.getAttribute('role')).toBe('status')
    expect(spinner.getAttribute('aria-label')).toBe('Loading')
    expect(spinner.hasAttribute('aria-hidden')).toBe(false)
    expect(spinner.getAttribute('viewBox')).toBe('0 0 24 24')
    const path = spinner.querySelector('path')!
    expect(path.namespaceURI).toBe('http://www.w3.org/2000/svg')
    expect(path.getAttribute('d')).toBe('M21 12a9 9 0 1 1-6.219-8.56')
  })

  it('takes a different label', async () => {
    await renderTemplate([Spinner], `<svg uiSpinner aria-label="Saving"></svg>`)
    expect(slot('spinner')!.getAttribute('aria-label')).toBe('Saving')
  })
})
