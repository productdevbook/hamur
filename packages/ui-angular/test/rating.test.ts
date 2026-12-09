import { Component, signal } from '@angular/core'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Rating } from '../src/rating'
import { flush, render, screen } from './helpers'

describe('Rating smoke', () => {
  it('renders the stars from a template, sets the value with a press and submits it', async () => {
    const onValueChange = vi.fn()
    @Component({
      imports: [Rating],
      template: `<form data-testid="form">
        <div
          hamurRatingRoot
          aria-label="Rating"
          name="rating"
          [defaultValue]="2"
          (valueChange)="onValueChange($event)"
        >
          @for (star of stars; track star) {
            <span hamurRatingItem [value]="star">★</span>
          }
          <button hamurRatingClear data-testid="clear"></button>
          <span hamurRatingValue data-testid="value"></span>
        </div>
      </form>`,
    })
    class Host {
      stars = [1, 2, 3, 4, 5]
      onValueChange = onValueChange
    }
    await render(Host)
    const user = userEvent.setup()
    const form = screen.getByTestId('form') as HTMLFormElement
    expect(screen.getByRole('radiogroup', { name: 'Rating' })).not.toBe(null)
    expect(screen.getByRole('radio', { name: '2 stars' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('value').textContent).toBe('2 out of 5')
    expect(Array.from(new FormData(form).entries())).toEqual([['rating', '2']])

    await user.click(screen.getByRole('radio', { name: '4 stars' }))
    await flush()
    expect(onValueChange.mock.calls[0][0].value).toBe(4)
    expect(onValueChange.mock.calls[0][0].details.reason).toBe('item-press')
    expect(screen.getByRole('radio', { name: '4 stars' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('value').textContent).toBe('4 out of 5')
    expect(Array.from(new FormData(form).entries())).toEqual([['rating', '4']])

    await user.click(screen.getByRole('button', { name: 'Clear rating' }))
    await flush()
    expect(onValueChange.mock.calls[1][0].value).toBe(null)
    expect(screen.getByTestId('clear')).toHaveAttribute('aria-disabled', 'true')
    expect(Array.from(new FormData(form).entries())).toEqual([['rating', '']])
  })

  it('names an Item by its bound aria-label instead of the star count', async () => {
    @Component({
      imports: [Rating],
      template: `<div hamurRatingRoot aria-label="Visit" [defaultValue]="2">
        @for (face of faces(); track face.value) {
          <span hamurRatingItem [value]="face.value" [attr.aria-label]="face.label"></span>
        }
      </div>`,
    })
    class Host {
      faces = signal([
        { value: 1, label: 'Bad' },
        { value: 2, label: 'Okay' },
        { value: 3, label: 'Good' },
      ])
    }
    const { component, user } = await render(Host)
    expect(screen.getAllByRole('radio').map((item) => item.getAttribute('aria-label'))).toEqual([
      'Bad',
      'Okay',
      'Good',
    ])
    expect(screen.getByRole('radio', { name: 'Okay' })).toHaveAttribute('aria-checked', 'true')

    component.faces.update((faces) =>
      faces.map((face) => (face.value === 2 ? { ...face, label: 'Fine' } : face)),
    )
    await flush()
    await user.click(screen.getByRole('radio', { name: 'Good' }))
    await flush()
    expect(screen.getByRole('radio', { name: 'Good' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: 'Fine' })).toHaveAttribute('aria-checked', 'false')
  })
})
