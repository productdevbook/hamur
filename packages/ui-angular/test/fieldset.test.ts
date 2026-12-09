import { Component } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { Field } from '../src/field'
import { Fieldset } from '../src/fieldset'
import { render, screen } from './helpers'

describe('Fieldset smoke', () => {
  it('labels the fieldset and disables its fields', async () => {
    @Component({
      imports: [Fieldset, Field],
      template: `
        <fieldset hamurFieldsetRoot disabled data-testid="root">
          <div hamurFieldsetLegend data-testid="legend">Legend</div>
          <div hamurFieldRoot data-testid="field"><input hamurFieldControl /></div>
        </fieldset>
      `,
    })
    class Host {}
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toBeDisabled()
    expect(root).toHaveAttribute('aria-labelledby', screen.getByTestId('legend').id)
    expect(screen.getByTestId('field')).toHaveAttribute('data-disabled')
  })
})
