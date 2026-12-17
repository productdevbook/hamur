<script lang="ts">
  import {
    Lightbox,
    LightboxAutoplayControl,
    LightboxBackdrop,
    LightboxBar,
    LightboxCaption,
    LightboxClose,
    LightboxFullscreenButton,
    LightboxImage,
    LightboxNext,
    LightboxPopup,
    LightboxPortal,
    LightboxPrevious,
    LightboxSlide,
    LightboxStage,
    LightboxThumbnail,
    LightboxThumbnails,
    LightboxTitle,
    LightboxTrigger,
    LightboxValue,
    LightboxViewport,
    LightboxZoomIn,
    LightboxZoomOut,
  } from '../../../svelte/lightbox'

  let {
    photos,
    title,
    barClass,
  }: {
    photos: { src: string; alt: string; caption: string; width: number; height: number }[]
    title: string
    barClass: string
  } = $props()
</script>

<Lightbox items={photos}>
  {#each photos as photo, index (photo.alt)}
    <LightboxTrigger {index}>
      <img src={photo.src} alt={photo.alt} />
    </LightboxTrigger>
  {/each}
  <LightboxPortal>
    <LightboxBackdrop />
    <LightboxPopup>
      <LightboxTitle>{title}</LightboxTitle>
      <LightboxBar class={barClass}>
        <LightboxValue />
        <LightboxZoomOut />
        <LightboxZoomIn />
        <LightboxAutoplayControl />
        <LightboxFullscreenButton />
        <LightboxClose />
      </LightboxBar>
      <LightboxStage>
        <LightboxViewport>
          {#snippet item(photo, index)}
            <LightboxSlide {index}>
              <LightboxImage {index} />
              <LightboxCaption {index}>{photo.caption}</LightboxCaption>
            </LightboxSlide>
          {/snippet}
        </LightboxViewport>
        <LightboxPrevious />
        <LightboxNext />
      </LightboxStage>
      <LightboxThumbnails>
        {#each photos as photo, index (photo.alt)}
          <LightboxThumbnail {index}>
            <img src={photo.src} alt="" />
          </LightboxThumbnail>
        {/each}
      </LightboxThumbnails>
    </LightboxPopup>
  </LightboxPortal>
</Lightbox>
