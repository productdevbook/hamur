import captions from '../../assets/media-player-captions.vtt'
import video from '../../assets/media-player-test-pattern.webm'
import { Stories } from '@hamur/ui-solid/stories'
import { play } from './_play'

export default function StoriesVideoExample() {
  return (
    <Stories.Root class="stories" aria-label="Lisbon" count={2} {...play('Root')}>
      <div class="stories-chrome">
        <Stories.Progress class="stories-progress" {...play('Progress')}>
          <Stories.ProgressSegment class="stories-segment" index={0} {...play('ProgressSegment')} />
          <Stories.ProgressSegment class="stories-segment" index={1} {...play('ProgressSegment')} />
        </Stories.Progress>
        <div class="stories-controls">
          <Stories.AutoplayControl class="stories-control" {...play('AutoplayControl')}>
            <svg class="stories-icon-play" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M5 3l8 5-8 5z" />
            </svg>
            <svg class="stories-icon-pause" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M5 3v10M11 3v10" />
            </svg>
          </Stories.AutoplayControl>
          <Stories.MuteButton class="stories-control" {...play('MuteButton')}>
            <svg class="stories-icon-volume" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 3 5 6H2v4h3l3 3zM11 5.5a3.5 3.5 0 0 1 0 5" />
            </svg>
            <svg class="stories-icon-muted" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 3 5 6H2v4h3l3 3zM11 6l3 4M14 6l-3 4" />
            </svg>
          </Stories.MuteButton>
        </div>
      </div>
      <Stories.Viewport class="stories-view" {...play('Viewport')}>
        <Stories.Item class="stories-slide" index={0} {...play('Item')}>
          <video class="stories-video" src={video} playsinline preload="auto">
            <track kind="captions" srclang="en" label="English" src={captions} default />
          </video>
        </Stories.Item>
        <Stories.Item
          class="stories-slide stories-slide-tram"
          index={1}
          duration={4000}
          {...play('Item')}
        >
          <p class="stories-heading">After the clip</p>
          <p class="stories-text">A story without media lasts as long as its duration.</p>
        </Stories.Item>
      </Stories.Viewport>
      <Stories.Previous class="stories-zone stories-zone-back" {...play('Previous')} />
      <Stories.Next class="stories-zone stories-zone-forward" {...play('Next')} />
    </Stories.Root>
  )
}
