<script lang="ts">
  import { Lightbox } from '../../../src/lightbox'

  const items = [
    { src: '/a.jpg', alt: 'A lake', width: 800, height: 600, caption: 'Lake' },
    { src: '/b.jpg', alt: 'A hill', width: 600, height: 800, caption: 'Hill' },
    { src: '/c.jpg', alt: 'A field', width: 800, height: 800, caption: 'Field' },
  ]
</script>

<Lightbox.Root defaultOpen defaultValue={1} {items}>
  <Lightbox.Trigger index={0}>A lake</Lightbox.Trigger>
  <Lightbox.Trigger index={1}>A hill</Lightbox.Trigger>
  <Lightbox.Portal>
    <Lightbox.Backdrop />
    <Lightbox.Popup>
      <Lightbox.Value />
      <Lightbox.ZoomOut />
      <Lightbox.ZoomIn />
      <Lightbox.Close />
      <Lightbox.Viewport>
        {#snippet item(entry, index)}
          <Lightbox.Slide {index}>
            <Lightbox.Image {index} />
            <Lightbox.Caption {index}>{entry.caption}</Lightbox.Caption>
          </Lightbox.Slide>
        {/snippet}
      </Lightbox.Viewport>
      <Lightbox.Previous />
      <Lightbox.Next />
      <Lightbox.Thumbnails>
        {#each [0, 1, 2] as index (index)}
          <Lightbox.Thumbnail {index} />
        {/each}
      </Lightbox.Thumbnails>
    </Lightbox.Popup>
  </Lightbox.Portal>
</Lightbox.Root>
