import { For } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'
import { Rating, RatingClear, RatingItem, RatingValue } from '../../solid/rating.tsx'
import { RatingDisplay, RatingDisplayItem } from '../../solid/rating-display.tsx'
import * as styles from '../../styles/rating.ts'
import * as display from '../../styles/rating-display.ts'
import { cn } from '../../styles/utils.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

const stars = [1, 2, 3, 4, 5]

function items(name = 'rating-item') {
  return [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]
}

function Example(props: { class?: string; defaultValue?: number; step?: number }) {
  return (
    <Rating
      aria-label="Rating"
      defaultValue={props.defaultValue ?? 2}
      step={props.step}
      class={props.class}
    >
      <For each={stars}>{(value) => <RatingItem value={value} />}</For>
      <RatingClear />
      <RatingValue />
    </Rating>
  )
}

describe('Rating', () => {
  it('renders a radiogroup of named stars with the classes of every part', async () => {
    await render(() => <Example class="mt-7" />)
    const root = slot('rating')!
    expect(root.getAttribute('role')).toBe('radiogroup')
    expect(root.getAttribute('aria-label')).toBe('Rating')
    expect(root.getAttribute('class')).toBe(cn(styles.ratingClassName, 'mt-7'))
    expect(items().map((star) => star.getAttribute('role'))).toEqual(stars.map(() => 'radio'))
    expect(items().map((star) => star.getAttribute('aria-label'))).toEqual([
      '1 star',
      '2 stars',
      '3 stars',
      '4 stars',
      '5 stars',
    ])
    expect(items()[0].getAttribute('class')).toBe(styles.ratingItemClassName)
    expect(slot('rating-clear')!.getAttribute('class')).toBe(styles.ratingClearClassName)
    expect(slot('rating-value')!.getAttribute('class')).toBe(styles.ratingValueClassName)
  })

  it('draws each star twice, the filled copy cut at --rating-item-fill', async () => {
    await render(() => <Example defaultValue={2.5} step={0.5} />)
    const third = items()[2]
    expect(third.getAttribute('data-fill')).toBe('partial')
    expect(third.style.getPropertyValue('--rating-item-fill')).toBe('50%')
    const svgs = [...third.querySelectorAll('svg')]
    expect(svgs.map((svg) => svg.getAttribute('class'))).toEqual([
      styles.ratingItemIconClassName,
      styles.ratingItemFillClassName,
    ])
    expect(svgs.every((svg) => svg.getAttribute('aria-hidden') === 'true')).toBe(true)
    expect(items()[3].getAttribute('data-fill')).toBe('empty')
  })

  it('raises the value with ArrowRight on the checked star and moves focus to the next', async () => {
    await render(() => <Example />)
    const [, second, third] = items()
    expect(second.getAttribute('aria-checked')).toBe('true')
    await interact(() => second.focus())
    await interact(() =>
      second.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })),
    )
    expect(third.getAttribute('aria-checked')).toBe('true')
    expect(second.getAttribute('aria-checked')).toBe('false')
    expect(document.activeElement).toBe(third)
    expect(slot('rating-value')!.textContent).toBe('3 out of 5')
  })

  it('names the clear button and gives it an icon', async () => {
    await render(() => <Example />)
    const clear = slot('rating-clear')!
    expect(clear.tagName).toBe('BUTTON')
    expect(clear.getAttribute('aria-label')).toBe('Clear rating')
    expect(clear.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  })
})

describe('RatingDisplay', () => {
  it('renders one named image with partly filled stars', async () => {
    await render(() => (
      <RatingDisplay value={3.5} class="mt-7">
        <For each={stars}>{(index) => <RatingDisplayItem index={index} />}</For>
      </RatingDisplay>
    ))
    const root = slot('rating-display')!
    expect(root.getAttribute('role')).toBe('img')
    expect(root.getAttribute('aria-label')).toBe('Rated 3.5 out of 5')
    expect(root.getAttribute('class')).toBe(cn(display.ratingDisplayClassName, 'mt-7'))
    const star = items('rating-display-item')[3]
    expect(star.getAttribute('class')).toBe(display.ratingDisplayItemClassName)
    expect(star.getAttribute('data-fill')).toBe('partial')
    expect(star.style.getPropertyValue('--rating-item-fill')).toBe('50%')
    expect([...star.querySelectorAll('svg')].map((svg) => svg.getAttribute('class'))).toEqual([
      display.ratingDisplayItemIconClassName,
      display.ratingDisplayItemFillClassName,
    ])
  })
})
