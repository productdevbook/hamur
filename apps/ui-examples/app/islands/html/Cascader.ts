import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-cascader id="location">
  <div class="field">
    <hamur-cascader-label class="select-label">Location</hamur-cascader-label>
    <div class="cascader-control">
      <hamur-cascader-trigger>
        <button type="button" class="select">
          <hamur-cascader-value
            class="select-value cascader-value"
            placeholder="Choose a city"
          ></hamur-cascader-value>
          <hamur-cascader-icon class="select-icon"></hamur-cascader-icon>
        </button>
      </hamur-cascader-trigger>
      <hamur-cascader-clear class="cascader-clear">
        <button type="button" aria-label="Clear">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </hamur-cascader-clear>
    </div>
  </div>
  <hamur-cascader-portal>
    <hamur-cascader-positioner class="select-positioner" side-offset="6">
      <hamur-cascader-popup class="select-popup cascader-popup">
        <!-- A copy of each template per column of the open path, and per item of a column. -->
        <hamur-cascader-columns class="cascader-columns" aria-label="Places">
          <template>
            <hamur-cascader-column class="cascader-column">
              <template>
                <hamur-cascader-item class="cascader-item">
                  <hamur-cascader-item-text class="cascader-item-text"></hamur-cascader-item-text>
                  <hamur-cascader-item-indicator class="cascader-item-indicator">
                    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                      <path d="M3 8.5l3 3 7-7" />
                    </svg>
                  </hamur-cascader-item-indicator>
                  <hamur-cascader-item-icon class="cascader-item-icon">
                    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                      <path d="M6 4l4 4-4 4" />
                    </svg>
                  </hamur-cascader-item-icon>
                </hamur-cascader-item>
              </template>
            </hamur-cascader-column>
          </template>
        </hamur-cascader-columns>
      </hamur-cascader-popup>
    </hamur-cascader-positioner>
  </hamur-cascader-portal>
</hamur-cascader>

<style>
  hamur-cascader-popup,
  hamur-cascader-column,
  hamur-cascader-item {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/cascader')
      const document = webDocument(el)

      const labels: Record<string, string> = {
        asia: 'Asia',
        japan: 'Japan',
        tokyo: 'Tokyo',
        osaka: 'Osaka',
        kyoto: 'Kyoto',
        korea: 'Korea',
        seoul: 'Seoul',
        busan: 'Busan',
        europe: 'Europe',
        france: 'France',
        paris: 'Paris',
        lyon: 'Lyon',
        germany: 'Germany',
        berlin: 'Berlin',
        munich: 'Munich',
        americas: 'Americas',
        canada: 'Canada',
        toronto: 'Toronto',
        vancouver: 'Vancouver',
        brazil: 'Brazil',
        'sao-paulo': 'São Paulo',
        rio: 'Rio de Janeiro',
      }
      const children: Record<string, string[]> = {
        asia: ['japan', 'korea'],
        japan: ['tokyo', 'osaka', 'kyoto'],
        korea: ['seoul', 'busan'],
        europe: ['france', 'germany'],
        france: ['paris', 'lyon'],
        germany: ['berlin', 'munich'],
        americas: ['canada', 'brazil'],
        canada: ['toronto', 'vancouver'],
        brazil: ['sao-paulo', 'rio'],
      }

      // The data is functions and arrays, so it is properties.
      const cascader = document.querySelector('#location')
      cascader.items = ['asia', 'europe', 'americas']
      cascader.getItemChildren = (value: string) => children[value]
      cascader.itemToStringLabel = (value: string) => labels[value]
    })()
  },
})
