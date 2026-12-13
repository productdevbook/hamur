import { Lightbox } from '@hamur/ui-react/lightbox'
import video from '../../assets/media-player-test-pattern.webm'
import { play } from './_play'

const scene = (sky: string, land: string, sun: string, width: number, height: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 12 8" preserveAspectRatio="xMidYMid slice"><rect x="-6" y="-6" width="24" height="20" fill="${sky}"/><circle cx="8.4" cy="2.4" r="1" fill="${sun}"/><path d="M-6 5.6H0L3 4l2.4 1 3-1.6 3.6 2H18V14H-6Z" fill="${land}"/></svg>`,
  )}`

const media = [
  {
    src: scene('#f4b27a', '#2f4f5f', '#ffe9b0', 1200, 800),
    alt: 'Sunrise over a still lake',
    caption: 'Lake at dawn',
    width: 1200,
    height: 800,
  },
  {
    type: 'video',
    src: video,
    thumbnail: scene('#202024', '#3a3a3f', '#8a8a90', 1200, 800),
    alt: 'A test pattern with a tone',
    caption: 'Test pattern with a tone',
  },
  {
    src: scene('#9cc6e8', '#d9a066', '#fff6d5', 1200, 800),
    alt: 'Sand dunes under a clear sky',
    caption: 'Dunes at noon',
    width: 1200,
    height: 800,
  },
]

export default function LightboxVideoExample() {
  return (
    <Lightbox.Root items={media} {...play('Root')}>
      <div className="lightbox-gallery">
        {media.map((item, index) => (
          <Lightbox.Trigger
            key={item.caption}
            index={index}
            className="lightbox-trigger"
            {...play('Trigger')}
          >
            <img src={item.thumbnail ?? item.src} alt={item.alt} />
          </Lightbox.Trigger>
        ))}
      </div>
      <Lightbox.Portal {...play('Portal')}>
        <Lightbox.Backdrop className="lightbox-backdrop" {...play('Backdrop')} />
        <Lightbox.Popup className="lightbox" {...play('Popup')}>
          <div className="lightbox-bar">
            <Lightbox.Value className="lightbox-value" {...play('Value')} />
            <Lightbox.Close className="lightbox-button lightbox-close" {...play('Close')} />
          </div>
          <div className="lightbox-stage">
            <Lightbox.Viewport className="lightbox-viewport" {...play('Viewport')}>
              {(item, index) => (
                <Lightbox.Slide index={index} className="lightbox-slide" {...play('Slide')}>
                  {item.type === 'video' ? (
                    <video className="lightbox-video" src={item.src} controls playsInline />
                  ) : (
                    <Lightbox.Image index={index} className="lightbox-image" {...play('Image')} />
                  )}
                  <Lightbox.Caption index={index} className="lightbox-caption" {...play('Caption')}>
                    {item.caption}
                  </Lightbox.Caption>
                </Lightbox.Slide>
              )}
            </Lightbox.Viewport>
            <Lightbox.Previous
              className="lightbox-button lightbox-arrow lightbox-previous"
              {...play('Previous')}
            />
            <Lightbox.Next className="lightbox-button lightbox-arrow lightbox-next" {...play('Next')} />
          </div>
        </Lightbox.Popup>
      </Lightbox.Portal>
    </Lightbox.Root>
  )
}
