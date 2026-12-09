import { Component } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { RatingDisplay } from '../src/rating-display'
import { render, screen } from './helpers'

describe('RatingDisplay smoke', () => {
  it('renders a RatingDisplay named by its value', async () => {
    @Component({
      imports: [RatingDisplay],
      template: `<div hamurRatingDisplayRoot [value]="3.5">
        @for (star of stars; track star) {
          <span hamurRatingDisplayItem [index]="star" data-star>★</span>
        }
      </div>`,
    })
    class Host {
      stars = [1, 2, 3, 4, 5]
    }
    await render(Host)
    expect(screen.getByRole('img', { name: 'Rated 3.5 out of 5' })).not.toBe(null)
    const fills = Array.from(document.querySelectorAll('[data-star]')).map((star) =>
      star.getAttribute('data-fill'),
    )
    expect(fills).toEqual(['full', 'full', 'full', 'partial', 'empty'])
  })
})
