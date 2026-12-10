import { afterEach, describe, expect, it } from 'vitest'
import { Spinner } from '../../solid/spinner.tsx'
import { spinnerClassName } from '../../styles/spinner.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

describe('Spinner', () => {
  itRendersParts([
    {
      name: 'Spinner',
      Component: Spinner,
      slot: 'spinner',
      tag: 'svg',
      className: spinnerClassName,
    },
  ])

  it('is a status named "Loading" that is not hidden from assistive technology', async () => {
    await render(() => <Spinner />)
    const spinner = slot('spinner')!
    expect(spinner.getAttribute('role')).toBe('status')
    expect(spinner.getAttribute('aria-label')).toBe('Loading')
    expect(spinner.hasAttribute('aria-hidden')).toBe(false)
    expect(spinner.querySelector('path')).not.toBe(null)
  })

  it('takes a different label', async () => {
    await render(() => <Spinner aria-label="Saving" />)
    expect(slot('spinner')!.getAttribute('aria-label')).toBe('Saving')
  })
})
