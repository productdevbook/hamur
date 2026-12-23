import { Stories } from '@hamur/ui-react/stories'
import { play } from './_play'

const STORIES = [
  { title: 'Dusk at the harbor', text: 'The last ferry leaves at half past nine.', look: 'dusk' },
  { title: 'Trams of the old town', text: 'Line 28 climbs past the cathedral.', look: 'tram' },
  {
    title: 'Market morning',
    text: 'Stalls open at seven, the fish is gone by ten.',
    look: 'market',
    duration: 8000,
    link: 'See the stalls',
  },
]

export default function StoriesExample() {
  return (
    <Stories.Root className="stories" aria-label="Lisbon" count={STORIES.length} {...play('Root')}>
      <div className="stories-chrome">
        <Stories.Progress className="stories-progress" {...play('Progress')}>
          {STORIES.map((story, index) => (
            <Stories.ProgressSegment
              key={story.title}
              className="stories-segment"
              index={index}
              {...play('ProgressSegment')}
            />
          ))}
        </Stories.Progress>
        <div className="stories-controls">
          <Stories.AutoplayControl className="stories-control" {...play('AutoplayControl')}>
            <svg className="stories-icon-play" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M5 3l8 5-8 5z" />
            </svg>
            <svg className="stories-icon-pause" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M5 3v10M11 3v10" />
            </svg>
          </Stories.AutoplayControl>
        </div>
      </div>
      <Stories.Viewport className="stories-view" {...play('Viewport')}>
        {STORIES.map((story, index) => (
          <Stories.Item
            key={story.title}
            className={`stories-slide stories-slide-${story.look}`}
            index={index}
            duration={story.duration}
            {...play('Item')}
          >
            <p className="stories-heading">{story.title}</p>
            <p className="stories-text">{story.text}</p>
            {story.link ? (
              <a className="stories-link" href="#route">
                {story.link}
              </a>
            ) : null}
          </Stories.Item>
        ))}
      </Stories.Viewport>
      <Stories.Previous className="stories-zone stories-zone-back" {...play('Previous')} />
      <Stories.Next className="stories-zone stories-zone-forward" {...play('Next')} />
    </Stories.Root>
  )
}
