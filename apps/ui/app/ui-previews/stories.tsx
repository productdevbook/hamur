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
      <StoriesAutoplayControl />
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
      <StoriesPrevious />
      <StoriesNext />
    </Stories>
  )
}
