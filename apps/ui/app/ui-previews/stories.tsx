import {
  Stories,
  StoriesAutoplayControl,
  StoriesItem,
  StoriesNext,
  StoriesPrevious,
  StoriesProgress,
  StoriesProgressSegment,
  StoriesViewport,
} from '@hamur/ui/react/stories'

export default function StoriesDemo() {
  return (
    <Stories count={3} aria-label="Lisbon walk">
      <StoriesProgress>
        <StoriesProgressSegment index={0} />
        <StoriesProgressSegment index={1} />
        <StoriesProgressSegment index={2} />
      </StoriesProgress>
      <StoriesAutoplayControl>
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M4 2l10 6-10 6z" />
        </svg>
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M3 2h4v12H3zM9 2h4v12H9z" />
        </svg>
      </StoriesAutoplayControl>
      <StoriesViewport>
        <StoriesItem
          index={0}
          className="bg-linear-to-b from-amber-300 via-orange-700 to-stone-950"
        >
          <strong className="text-xl">Market morning</strong>
          <p>The stalls open at seven.</p>
        </StoriesItem>
        <StoriesItem index={1} className="bg-linear-to-b from-teal-300 via-teal-800 to-slate-950">
          <strong className="text-xl">The old town</strong>
          <p>Take the tram up the hill.</p>
        </StoriesItem>
        <StoriesItem
          index={2}
          className="bg-linear-to-b from-rose-300 via-purple-800 to-indigo-950"
        >
          <strong className="text-xl">Dusk at the harbor</strong>
          <p>Catch the last ferry at nine.</p>
        </StoriesItem>
      </StoriesViewport>
      <StoriesPrevious>
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M10 2L4 8l6 6 1.5-1.5L7 8l4.5-4.5z" />
        </svg>
      </StoriesPrevious>
      <StoriesNext>
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M6 2l6 6-6 6-1.5-1.5L9 8 4.5 3.5z" />
        </svg>
      </StoriesNext>
    </Stories>
  )
}
