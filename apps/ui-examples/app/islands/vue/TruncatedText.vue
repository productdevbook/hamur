<script setup lang="ts">
import { Tooltip } from '@hamur/ui-vue/tooltip'
import { TruncatedText } from '@hamur/ui-vue/truncated-text'
import { play } from './_play'

const ITEMS = [
  {
    label: 'Cut at the end',
    truncate: 'end',
    lines: 1,
    text: 'Quarterly revenue report, northern region, final draft',
  },
  {
    label: 'Cut after two lines',
    truncate: 'end',
    lines: 2,
    text: 'The new checkout keeps the basket while you sign in, remembers the delivery address and shows the full price, taxes included, before the last step.',
  },
  {
    label: 'Cut in the middle',
    truncate: 'middle',
    lines: 1,
    text: 'storefront/packages/checkout/src/components/PaymentSummary.tsx',
  },
  { label: 'Fits, stays whole', truncate: 'end', lines: 1, text: 'Notes.md' },
] as const
</script>

<template>
  <Tooltip.Provider>
    <div class="truncated-text-stack">
      <label class="truncated-text-wide">
        Box width
        <select class="truncated-text-toggle">
          <option value="box-narrow">Narrow</option>
          <option value="box-wide">Wide</option>
        </select>
      </label>
      <div v-for="item in ITEMS" :key="item.label">
        <span class="truncated-text-caption">{{ item.label }}</span>
        <div class="truncated-text-box">
          <TruncatedText.Root :truncate="item.truncate" :lines="item.lines" v-bind="play('Root', item === ITEMS[0])">
            <TruncatedText.Text class="truncated-text-line" v-bind="play('Text', item === ITEMS[0])">{{ item.text }}</TruncatedText.Text>
            <TruncatedText.Portal v-bind="play('Portal', item === ITEMS[0])">
              <TruncatedText.Positioner :side-offset="8" v-bind="play('Positioner', item === ITEMS[0])">
                <TruncatedText.Popup class="truncated-text-popup" v-bind="play('Popup', item === ITEMS[0])">
                  <TruncatedText.Arrow class="truncated-text-arrow" v-bind="play('Arrow', item === ITEMS[0])" />
                  {{ item.text }}
                </TruncatedText.Popup>
              </TruncatedText.Positioner>
            </TruncatedText.Portal>
          </TruncatedText.Root>
        </div>
      </div>
    </div>
  </Tooltip.Provider>
</template>
