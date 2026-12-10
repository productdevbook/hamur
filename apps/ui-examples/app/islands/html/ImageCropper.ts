import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <hamur-image-cropper class="image-cropper" id="cropper">
    <hamur-image-cropper-viewport class="image-cropper-viewport">
      <hamur-image-cropper-image>
        <img alt="Purple mountains above a lake at sunset" />
      </hamur-image-cropper-image>
      <hamur-image-cropper-area class="image-cropper-area">
        <hamur-image-cropper-grid class="image-cropper-grid"></hamur-image-cropper-grid>
        <hamur-image-cropper-handle
          class="image-cropper-handle"
          position="top"
        ></hamur-image-cropper-handle>
        <hamur-image-cropper-handle
          class="image-cropper-handle"
          position="right"
        ></hamur-image-cropper-handle>
        <hamur-image-cropper-handle
          class="image-cropper-handle"
          position="bottom"
        ></hamur-image-cropper-handle>
        <hamur-image-cropper-handle
          class="image-cropper-handle"
          position="left"
        ></hamur-image-cropper-handle>
        <hamur-image-cropper-handle
          class="image-cropper-handle"
          position="top-left"
        ></hamur-image-cropper-handle>
        <hamur-image-cropper-handle
          class="image-cropper-handle"
          position="top-right"
        ></hamur-image-cropper-handle>
        <hamur-image-cropper-handle
          class="image-cropper-handle"
          position="bottom-left"
        ></hamur-image-cropper-handle>
        <hamur-image-cropper-handle
          class="image-cropper-handle"
          position="bottom-right"
        ></hamur-image-cropper-handle>
      </hamur-image-cropper-area>
    </hamur-image-cropper-viewport>
    <hamur-image-cropper-status></hamur-image-cropper-status>
  </hamur-image-cropper>
  <div class="row image-cropper-toolbar">
    <button class="button" type="button" data-turn="-90">Rotate left</button>
    <button class="button" type="button" data-turn="90">Rotate right</button>
    <button class="button" type="button" data-zoom="0.25">Zoom in</button>
    <button class="button" type="button" data-zoom="-0.25">Zoom out</button>
  </div>
  <p class="muted" id="crop-text"></p>
</div>

<style>
  hamur-image-cropper,
  hamur-image-cropper-viewport,
  hamur-image-cropper-area {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/image-cropper')
      const document = webDocument(el)

      const cropper = document.querySelector('#cropper')
      const image = cropper.querySelector('hamur-image-cropper-image')
      image.src =
        "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='960' height='640'%3E%3Crect width='960' height='640' fill='%23f59e0b'/%3E%3Cpath d='M0 420 260 180 470 380 650 220 960 440V640H0Z' fill='%236d28d9'/%3E%3Crect y='470' width='960' height='170' fill='%231e3a8a'/%3E%3C/svg%3E"

      // The zoom and the rotation are options the buttons write; the changes are events.
      let zoom = 1
      let rotation = 0
      for (const button of document.querySelectorAll('[data-turn]'))
        button.addEventListener('click', () => {
          rotation = (rotation + Number(button.dataset.turn) + 360) % 360
          cropper.rotation = rotation
        })
      for (const button of document.querySelectorAll('[data-zoom]'))
        button.addEventListener('click', () => {
          zoom = Math.min(5, Math.max(1, zoom + Number(button.dataset.zoom)))
          cropper.zoom = zoom
        })
      cropper.addEventListener('zoomchange', (event) => {
        zoom = event.detail.value
        cropper.zoom = zoom
      })
      cropper.addEventListener('valuechange', (event) => {
        const crop = event.detail.value
        document.querySelector('#crop-text').textContent = crop
          ? `Crop: ${Math.round(crop.width)} by ${Math.round(crop.height)} at ${Math.round(crop.x)}, ${Math.round(crop.y)}.`
          : ''
      })
    })()
  },
})
