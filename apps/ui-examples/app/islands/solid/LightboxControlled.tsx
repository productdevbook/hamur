import { createSignal, For } from 'solid-js'
import { Lightbox } from '@hamur/ui-solid/lightbox'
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
    src: scene('#3b2d5c', '#1d1a2b', '#f7c873', 1200, 800),
    alt: 'Hills under a dusk sky',
    caption: 'Hills at dusk',
    width: 1200,
    height: 800,
  },
]

export default function LightboxControlledExample() {
  const [open, setOpen] = createSignal(false)
  const [value, setValue] = createSignal(0)
  return (
    <div class="stack">
      <Lightbox.Root
        items={photos}
        open={open()}
        value={value()}
        loop
        {...play('Root', {
          onOpenChange: (next: boolean) => setOpen(next),
          onValueChange: (next: number) => setValue(next),
        })}
      >
        <div class="lightbox-gallery">
          <For each={photos}>
            {(photo, index) => (
              <Lightbox.Trigger index={index()} class="lightbox-trigger" {...play('Trigger')}>
                <img src={photo.src} alt={photo.alt} />
              </Lightbox.Trigger>
            )}
          </For>
        </div>
        <Lightbox.Portal {...play('Portal')}>
          <Lightbox.Backdrop class="lightbox-backdrop" {...play('Backdrop')} />
          <Lightbox.Popup class="lightbox" {...play('Popup')}>
            <div class="lightbox-bar">
              <Lightbox.Value class="lightbox-value" {...play('Value')} />
              <Lightbox.Close class="lightbox-button lightbox-close" {...play('Close')} />
            </div>
            <div class="lightbox-stage">
              <Lightbox.Viewport class="lightbox-viewport" {...play('Viewport')}>
                {(photo, index) => (
                  <Lightbox.Slide index={index} class="lightbox-slide" {...play('Slide')}>
                    <Lightbox.Image index={index} class="lightbox-image" {...play('Image')} />
                    <Lightbox.Caption index={index} class="lightbox-caption" {...play('Caption')}>
                      {photo.caption}
                    </Lightbox.Caption>
                  </Lightbox.Slide>
                )}
              </Lightbox.Viewport>
              <Lightbox.Previous
                class="lightbox-button lightbox-arrow lightbox-previous"
                {...play('Previous')}
              />
              <Lightbox.Next class="lightbox-button lightbox-arrow lightbox-next" {...play('Next')} />
            </div>
          </Lightbox.Popup>
        </Lightbox.Portal>
      </Lightbox.Root>
      <div class="row">
        <button
          type="button"
          class="button"
          onClick={() => {
            setValue(photos.length - 1)
            setOpen(true)
          }}
        >
          Show the last photo
        </button>
      </div>
      <p class="muted">
        {open() ? 'Open' : 'Closed'}, photo {value() + 1} of {photos.length}:{' '}
        {photos[value()].caption}
      </p>
    </div>
  )
}
