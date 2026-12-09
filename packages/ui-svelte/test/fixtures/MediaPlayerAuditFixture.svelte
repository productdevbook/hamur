<script lang="ts">
  import { untrack } from 'svelte'
  import { DirectionProvider } from '../../src/direction-provider'
  import { MediaPlayer } from '../../src/media-player'

  let {
    root = {},
    media = {},
    controls = {},
    play = {},
    seekBack = {},
    seekForward = {},
    seek = {},
    seekThumb = {},
    time = {},
    mute = {},
    volume = {},
    volumeThumb = {},
    captions = {},
    pip = {},
    fullscreen = {},
    error = {},
    renderPart = '',
    withMedia = true,
    rtl = false,
    iconOnly = false,
    errorChildren = false,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()

  const rendered = (name: string) => (renderPart === name ? { nativeButton: false } : {})
  const names = [
    'root', 'media', 'controls', 'play', 'seekBack', 'seekForward', 'seek', 'seekControl',
    'seekTrack', 'seekBuffered', 'seekIndicator', 'seekThumb', 'timeCurrent', 'timeDuration',
    'timeRemaining', 'mute', 'volume', 'volumeControl', 'volumeTrack', 'volumeIndicator',
    'volumeThumb', 'captions', 'pip', 'fullscreen', 'error',
  ]
  let refs = $state<Record<string, any>>(
    Object.fromEntries(names.map((name) => [name, null])),
  )
  $effect(() => {
    const current = { ...refs }
    untrack(() => record('refs', current))
  })
</script>

{#snippet custom(props: Record<string, any>, state: any)}
  <i data-rendered={JSON.stringify(state)} {...props}>{@render props.children?.()}</i>
{/snippet}

{#snippet audio(props: Record<string, any>)}
  <audio {...props}></audio>
{/snippet}

{#snippet body()}
  <MediaPlayer.Root data-testid="root" bind:ref={refs.root} {...root}>
    {#if withMedia}
      <MediaPlayer.Media data-testid="media" bind:ref={refs.media} render={renderPart === 'audio' ? audio : undefined} {...media} />
    {/if}
    <MediaPlayer.Controls data-testid="controls" bind:ref={refs.controls} {...controls}>
      <MediaPlayer.Seek data-testid="seek" bind:ref={refs.seek} {...seek}>
        <MediaPlayer.SeekControl data-testid="seek-control" bind:ref={refs.seekControl}>
          <MediaPlayer.SeekTrack data-testid="seek-track" bind:ref={refs.seekTrack}>
            <MediaPlayer.SeekBuffered data-testid="seek-buffered" bind:ref={refs.seekBuffered} />
            <MediaPlayer.SeekIndicator data-testid="seek-indicator" bind:ref={refs.seekIndicator} />
            <MediaPlayer.SeekThumb data-testid="seek-thumb" bind:ref={refs.seekThumb} {...seekThumb} />
          </MediaPlayer.SeekTrack>
        </MediaPlayer.SeekControl>
      </MediaPlayer.Seek>
      <MediaPlayer.PlayButton data-testid="play" bind:ref={refs.play} render={renderPart === 'play' ? custom : undefined} {...rendered('play')} {...play}>
        {#if !iconOnly}Play it{:else}<svg aria-hidden="true" viewBox="0 0 1 1"></svg>{/if}
      </MediaPlayer.PlayButton>
      <MediaPlayer.SeekButton data-testid="seek-back" amount={-10} bind:ref={refs.seekBack} {...seekBack}>
        {#if iconOnly}<svg aria-hidden="true" viewBox="0 0 1 1"></svg>{:else}Back{/if}
      </MediaPlayer.SeekButton>
      <MediaPlayer.SeekButton data-testid="seek-forward" amount={10} bind:ref={refs.seekForward} {...seekForward}>
        {#if iconOnly}<svg aria-hidden="true" viewBox="0 0 1 1"></svg>{:else}Forward{/if}
      </MediaPlayer.SeekButton>
      <MediaPlayer.MuteButton data-testid="mute" bind:ref={refs.mute} {...mute}>
        {#if iconOnly}<svg aria-hidden="true" viewBox="0 0 1 1"></svg>{:else}Mute it{/if}
      </MediaPlayer.MuteButton>
      <MediaPlayer.Volume data-testid="volume" bind:ref={refs.volume} {...volume}>
        <MediaPlayer.VolumeControl data-testid="volume-control" bind:ref={refs.volumeControl}>
          <MediaPlayer.VolumeTrack data-testid="volume-track" bind:ref={refs.volumeTrack}>
            <MediaPlayer.VolumeIndicator data-testid="volume-indicator" bind:ref={refs.volumeIndicator} />
            <MediaPlayer.VolumeThumb data-testid="volume-thumb" bind:ref={refs.volumeThumb} {...volumeThumb} />
          </MediaPlayer.VolumeTrack>
        </MediaPlayer.VolumeControl>
      </MediaPlayer.Volume>
      <MediaPlayer.Time data-testid="time-current" bind:ref={refs.timeCurrent} render={renderPart === 'time' ? custom : undefined} {...time} />
      <MediaPlayer.Time data-testid="time-duration" type="duration" bind:ref={refs.timeDuration} />
      <MediaPlayer.Time data-testid="time-remaining" type="remaining" bind:ref={refs.timeRemaining} />
      <MediaPlayer.CaptionsButton data-testid="captions" bind:ref={refs.captions} {...captions}>CC</MediaPlayer.CaptionsButton>
      <MediaPlayer.PictureInPictureButton data-testid="pip" bind:ref={refs.pip} {...pip}>PiP</MediaPlayer.PictureInPictureButton>
      <MediaPlayer.FullscreenButton data-testid="fullscreen" bind:ref={refs.fullscreen} {...fullscreen}>Full</MediaPlayer.FullscreenButton>
    </MediaPlayer.Controls>
    {#if errorChildren}
      <MediaPlayer.Error data-testid="error" bind:ref={refs.error} {...error}>Custom failure</MediaPlayer.Error>
    {:else}
      <MediaPlayer.Error data-testid="error" bind:ref={refs.error} render={renderPart === 'error' ? custom : undefined} {...error} />
    {/if}
  </MediaPlayer.Root>
{/snippet}

{#if rtl}
  <DirectionProvider direction="rtl">{@render body()}</DirectionProvider>
{:else}
  {@render body()}
{/if}
