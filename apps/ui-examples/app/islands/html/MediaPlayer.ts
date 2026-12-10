import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-media-player class="media-player media-player-audio" aria-label="Test tone">
  <hamur-media-player-media>
    <audio preload="metadata"></audio>
  </hamur-media-player-media>
  <hamur-media-player-controls class="media-player-controls">
    <hamur-media-player-seek class="media-player-seek">
      <hamur-media-player-seek-control class="media-player-control">
        <hamur-media-player-seek-track class="media-player-track">
          <hamur-media-player-seek-buffered class="media-player-buffered"></hamur-media-player-seek-buffered>
          <hamur-media-player-seek-indicator class="media-player-indicator"></hamur-media-player-seek-indicator>
          <hamur-media-player-seek-thumb class="media-player-thumb"></hamur-media-player-seek-thumb>
        </hamur-media-player-seek-track>
      </hamur-media-player-seek-control>
    </hamur-media-player-seek>
    <hamur-media-player-play-button>
      <button type="button" class="media-player-button">
        <svg class="media-player-icon-play" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 4v16l14-8z" />
        </svg>
        <svg class="media-player-icon-pause" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7 4v16M17 4v16" />
        </svg>
      </button>
    </hamur-media-player-play-button>
    <hamur-media-player-time class="media-player-time"></hamur-media-player-time>
    <hamur-media-player-time class="media-player-time" type="duration"></hamur-media-player-time>
    <hamur-media-player-mute-button>
      <button type="button" class="media-player-button">
        <svg class="media-player-icon-volume" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M11 5 6 9H3v6h3l5 4zM16 9a5 5 0 0 1 0 6" />
        </svg>
        <svg class="media-player-icon-muted" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M11 5 6 9H3v6h3l5 4zM22 9l-6 6M16 9l6 6" />
        </svg>
      </button>
    </hamur-media-player-mute-button>
    <hamur-media-player-volume class="media-player-volume">
      <hamur-media-player-volume-control class="media-player-control">
        <hamur-media-player-volume-track class="media-player-track">
          <hamur-media-player-volume-indicator class="media-player-indicator"></hamur-media-player-volume-indicator>
          <hamur-media-player-volume-thumb class="media-player-thumb"></hamur-media-player-volume-thumb>
        </hamur-media-player-volume-track>
      </hamur-media-player-volume-control>
    </hamur-media-player-volume>
  </hamur-media-player-controls>
  <hamur-media-player-error class="media-player-error"></hamur-media-player-error>
</hamur-media-player>

<style>
  hamur-media-player,
  hamur-media-player-seek-track,
  hamur-media-player-volume-track,
  hamur-media-player-error {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/media-player')
      const document = webDocument(el)

      // A four-second 440 Hz tone, written as a WAV file, so the example needs no media file.
      const rate = 8000
      const samples = rate * 4
      const view = new DataView(new ArrayBuffer(44 + samples * 2))
      const text = (at: number, value: string) =>
        [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)))
      text(0, 'RIFF')
      view.setUint32(4, 36 + samples * 2, true)
      text(8, 'WAVEfmt ')
      view.setUint32(16, 16, true)
      view.setUint16(20, 1, true)
      view.setUint16(22, 1, true)
      view.setUint32(24, rate, true)
      view.setUint32(28, rate * 2, true)
      view.setUint16(32, 2, true)
      view.setUint16(34, 16, true)
      text(36, 'data')
      view.setUint32(40, samples * 2, true)
      for (let i = 0; i < samples; i += 1) {
        view.setInt16(44 + i * 2, Math.sin((2 * Math.PI * 440 * i) / rate) * 8000, true)
      }
      document.querySelector('audio').src = URL.createObjectURL(
        new Blob([view], { type: 'audio/wav' }),
      )
    })()
  },
})
