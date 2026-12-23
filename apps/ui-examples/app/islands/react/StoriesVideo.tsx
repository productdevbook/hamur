import captions from '../../assets/media-player-captions.vtt'
import video from '../../assets/media-player-test-pattern.webm'
import { Stories } from '@hamur/ui-react/stories'
import { play } from './_play'

export default function StoriesVideoExample() {
  return (
    <Stories.Root className="stories" aria-label="Lisbon" count={2} {...play('Root')}>
      <div className="stories-chrome">
        <Stories.Progress className="stories-progress" {...play('Progress')}>
          <Stories.ProgressSegment
            className="stories-segment"
            index={0}
            {...play('ProgressSegment')}
          />
          <Stories.ProgressSegment
            className="stories-segment"
            index={1}
            {...play('ProgressSegment')}
          />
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
          <Stories.MuteButton className="stories-control" {...play('MuteButton')}>
            <svg className="stories-icon-volume" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 3 5 6H2v4h3l3 3zM11 5.5a3.5 3.5 0 0 1 0 5" />
            </svg>
            <svg className="stories-icon-muted" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 3 5 6H2v4h3l3 3zM11 6l3 4M14 6l-3 4" />
            </svg>
          </Stories.MuteButton>
        </div>
      </div>
      <Stories.Viewport className="stories-view" {...play('Viewport')}>
        <Stories.Item className="stories-slide" index={0} {...play('Item')}>
          <video className="stories-video" src={video} playsInline preload="auto">
            <track kind="captions" srcLang="en" label="English" src={captions} default />
          </video>
        </Stories.Item>
        <Stories.Item
          className="stories-slide stories-slide-tram"
          index={1}
          duration={4000}
          {...play('Item')}
        >
          <p className="stories-heading">After the clip</p>
          <p className="stories-text">A story without media lasts as long as its duration.</p>
        </Stories.Item>
      </Stories.Viewport>
      <Stories.Previous className="stories-zone stories-zone-back" {...play('Previous')} />
      <Stories.Next className="stories-zone stories-zone-forward" {...play('Next')} />
    </Stories.Root>
  )
}
