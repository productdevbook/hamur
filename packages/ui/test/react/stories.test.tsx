import { afterEach, expect, it } from 'vitest'
import {
  Stories,
  StoriesProgress,
  StoriesProgressSegment,
  StoriesViewport,
  StoriesItem,
} from '../../react/stories.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

it('marks the active slide and its matching segment', async () => {
  const root = await render(
    <Stories count={2} defaultPlaying={false} aria-label="Trip">
      <StoriesProgress>
        <StoriesProgressSegment index={0} />
        <StoriesProgressSegment index={1} />
      </StoriesProgress>
      <StoriesViewport>
        <StoriesItem index={0}>Day</StoriesItem>
        <StoriesItem index={1}>Night</StoriesItem>
      </StoriesViewport>
    </Stories>,
  )
  expect(
    root
      .querySelector('[data-slot="stories-progress-segment"][data-active]')
      ?.getAttribute('data-index'),
  ).toBe('0')
  expect(root.querySelector('[data-slot="stories-item"][data-active]')?.textContent).toBe('Day')
})
