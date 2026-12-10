import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<div class="field">
  <span id="accent-label" class="color-swatch-picker-label">Accent color</span>
  <hamur-color-picker class="color-picker-row" value="#6699cc" aria-labelledby="accent-label">
    <hamur-color-picker-trigger>
      <button class="button color-picker-trigger">
        <hamur-color-swatch class="color-swatch"></hamur-color-swatch>
      </button>
    </hamur-color-picker-trigger>
    <hamur-color-picker-value class="color-picker-value"></hamur-color-picker-value>
    <hamur-color-picker-portal>
      <hamur-color-picker-positioner side-offset="8">
        <hamur-color-picker-popup class="popover color-picker-popup">
          <hamur-color-picker-area class="color-picker-area">
            <hamur-color-picker-area-thumb
              class="color-picker-thumb"
            ></hamur-color-picker-area-thumb>
          </hamur-color-picker-area>
          <hamur-color-picker-channel-slider class="color-picker-slider" channel="hue">
            <hamur-color-picker-channel-slider-thumb
              class="color-picker-thumb"
            ></hamur-color-picker-channel-slider-thumb>
          </hamur-color-picker-channel-slider>
          <hamur-color-picker-channel-slider
            class="color-picker-slider color-picker-alpha"
            channel="alpha"
          >
            <hamur-color-picker-channel-slider-thumb
              class="color-picker-thumb"
            ></hamur-color-picker-channel-slider-thumb>
          </hamur-color-picker-channel-slider>
          <hamur-color-picker-input
            ><input class="input color-picker-input"
          /></hamur-color-picker-input>
          <hamur-color-swatch-picker class="color-swatch-picker" aria-label="Presets">
            <hamur-color-swatch-picker-item
              class="color-swatch-picker-item"
              value="#e5484d"
            ></hamur-color-swatch-picker-item>
            <hamur-color-swatch-picker-item
              class="color-swatch-picker-item"
              value="#f76b15"
            ></hamur-color-swatch-picker-item>
            <hamur-color-swatch-picker-item
              class="color-swatch-picker-item"
              value="#ffc53d"
            ></hamur-color-swatch-picker-item>
            <hamur-color-swatch-picker-item
              class="color-swatch-picker-item"
              value="#46a758"
            ></hamur-color-swatch-picker-item>
            <hamur-color-swatch-picker-item
              class="color-swatch-picker-item"
              value="#0090ff"
            ></hamur-color-swatch-picker-item>
            <hamur-color-swatch-picker-item
              class="color-swatch-picker-item"
              value="#8e4ec6"
            ></hamur-color-swatch-picker-item>
          </hamur-color-swatch-picker>
          <hamur-color-picker-close><button class="button">Done</button></hamur-color-picker-close>
        </hamur-color-picker-popup>
      </hamur-color-picker-positioner>
    </hamur-color-picker-portal>
  </hamur-color-picker>
</div>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/color-swatch-picker')
      await import('@hamur/ui-web/color-picker')
    })()
  },
})
