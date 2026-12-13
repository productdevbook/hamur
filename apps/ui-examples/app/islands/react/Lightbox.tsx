import { Lightbox } from '@hamur/ui-react/lightbox'
import { play } from './_play'

const scene = (sky: string, land: string, sun: string, width: number, height: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 12 8" preserveAspectRatio="xMidYMid slice"><rect x="-6" y="-6" width="24" height="20" fill="${sky}"/><circle cx="8.4" cy="2.4" r="1" fill="${sun}"/><path d="M-6 5.6H0L3 4l2.4 1 3-1.6 3.6 2H18V14H-6Z" fill="${land}"/></svg>`,
  )}`

const photos = [
  {
    src: scene('#f4b27a', '#2f4f5f', '#ffe9b0', 1200, 800),
    alt: 'Sunrise over a still lake',
    caption: 'Lake at dawn',
    width: 1200,
    height: 800,
  },
  {
    src: scene('#9cc6e8', '#d9a066', '#fff6d5', 1200, 800),
    alt: 'Sand dunes under a clear sky',
    caption: 'Dunes at noon',
    width: 1200,
    height: 800,
  },
  {
    src: scene('#c9dcef', '#5c6b7a', '#ffffff', 800, 1200),
    alt: 'A glacier between dark peaks',
    caption: 'Glacier',
    width: 800,
    height: 1200,
  },
  {
    src: scene('#3b2d5c', '#1d1a2b', '#f7c873', 1200, 800),
    alt: 'Hills under a dusk sky',
    caption: 'Hills at dusk',
    width: 1200,
    height: 800,
  },
  {
    src: scene('#a9c4b0', '#2c4a35', '#e8f0e0', 1200, 900),
    alt: 'A forest after rain',
    caption: 'Forest',
    width: 1200,
    height: 900,
  },
]

export default function LightboxExample() {
  return (
    <Lightbox.Root items={photos} {...play('Root')}>
      <div className="lightbox-gallery">
        {photos.map((photo, index) => (
          <Lightbox.Trigger
            key={photo.caption}
            index={index}
            className="lightbox-trigger"
            {...play('Trigger')}
          >
            <img src={photo.src} alt={photo.alt} />
          </Lightbox.Trigger>
        ))}
      </div>
      <Lightbox.Portal {...play('Portal')}>
        <Lightbox.Backdrop className="lightbox-backdrop" {...play('Backdrop')} />
        <Lightbox.Popup className="lightbox" {...play('Popup')}>
          <div className="lightbox-bar">
            <Lightbox.Value className="lightbox-value" {...play('Value')} />
            <Lightbox.ZoomOut className="lightbox-button lightbox-zoom-out" {...play('ZoomOut')} />
            <Lightbox.ZoomIn className="lightbox-button lightbox-zoom-in" {...play('ZoomIn')} />
            <Lightbox.Close className="lightbox-button lightbox-close" {...play('Close')} />
          </div>
          <div className="lightbox-stage">
            <Lightbox.Viewport className="lightbox-viewport" {...play('Viewport')}>
              {(photo, index) => (
                <Lightbox.Slide index={index} className="lightbox-slide" {...play('Slide')}>
                  <Lightbox.Image index={index} className="lightbox-image" {...play('Image')} />
                  <Lightbox.Caption index={index} className="lightbox-caption" {...play('Caption')}>
                    {photo.caption}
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
          <Lightbox.Thumbnails className="lightbox-thumbnails" {...play('Thumbnails')}>
            {photos.map((photo, index) => (
              <Lightbox.Thumbnail
                key={photo.caption}
                index={index}
                className="lightbox-thumbnail"
                {...play('Thumbnail')}
              >
                <img src={photo.src} alt="" />
              </Lightbox.Thumbnail>
            ))}
          </Lightbox.Thumbnails>
        </Lightbox.Popup>
      </Lightbox.Portal>
    </Lightbox.Root>
  )
}
