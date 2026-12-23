import { useState } from 'react'
import { Dialog } from '@hamur/ui-react/dialog'
import { Stories } from '@hamur/ui-react/stories'
import { play } from './_play'

const PEOPLE = [
  {
    name: 'Ana',
    stories: [
      { title: 'Dusk at the harbor', text: 'The last ferry leaves late.', look: 'dusk' },
      { title: 'Trams of the old town', text: 'Line 28 climbs the hill.', look: 'tram' },
    ],
  },
  {
    name: 'Bo',
    stories: [
      { title: 'Market morning', text: 'Stalls open at seven.', look: 'market' },
      { title: 'Lanterns by the river', text: 'The night market closes at one.', look: 'dusk' },
    ],
  },
]

export default function StoriesDialogExample() {
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState(0)
  const [first, setFirst] = useState(0)
  const [seen, setSeen] = useState<string[]>([])
  const person = PEOPLE[current]
  function show(index: number) {
    const unseen = PEOPLE[index].stories.findIndex((story) => !seen.includes(story.title))
    setFirst(Math.max(0, unseen))
    setCurrent(index)
    setOpen(true)
  }
  function onComplete() {
    if (current < PEOPLE.length - 1) show(current + 1)
    else setOpen(false)
  }
  function onStartReached() {
    if (current > 0) show(current - 1)
  }
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <div className="stories-tray">
        {PEOPLE.map((each, index) => (
          <button
            key={each.name}
            type="button"
            className="stories-avatar"
            aria-label={`Stories by ${each.name}`}
            data-seen={each.stories.every((story) => seen.includes(story.title)) ? '' : undefined}
            onClick={() => show(index)}
          >
            {each.name}
          </button>
        ))}
      </div>
      <Dialog.Portal>
        <Dialog.Backdrop className="stories-backdrop" />
        <Dialog.Popup className="stories-popup">
          <Dialog.Title className="stories-title">Stories</Dialog.Title>
          <Stories.Root
            className="stories"
            key={person.name}
            aria-label={person.name}
            count={person.stories.length}
            defaultValue={first}
            onItemSeen={(index) => setSeen((all) => [...all, person.stories[index].title])}
            onComplete={onComplete}
            onStartReached={onStartReached}
            {...play('Root')}
          >
            <div className="stories-chrome">
              <Stories.Progress className="stories-progress" {...play('Progress')}>
                {person.stories.map((story, index) => (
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
              {person.stories.map((story, index) => (
                <Stories.Item
                  key={story.title}
                  className={`stories-slide stories-slide-${story.look}`}
                  index={index}
                  {...play('Item')}
                >
                  <p className="stories-heading">{story.title}</p>
                  <p className="stories-text">{story.text}</p>
                </Stories.Item>
              ))}
            </Stories.Viewport>
            <Stories.Previous className="stories-zone stories-zone-back" {...play('Previous')} />
            <Stories.Next className="stories-zone stories-zone-forward" {...play('Next')} />
          </Stories.Root>
          <Dialog.Close className="button">Close</Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
