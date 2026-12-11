<script setup lang="ts">
import { Tooltip } from '@hamur/ui-vue/tooltip'
import { play } from './_play'
</script>

<template>
  <Tooltip.Provider v-bind="play('Provider')">
    <Tooltip.Root v-bind="play('Root')">
      <Tooltip.Trigger class="button" aria-label="Bold" v-bind="play('Trigger')">B</Tooltip.Trigger>
      <Tooltip.Portal v-bind="play('Portal')">
        <Tooltip.Positioner :side-offset="8" v-bind="play('Positioner')">
          <Tooltip.Popup class="tooltip" v-bind="play('Popup')">
            <Tooltip.Arrow class="arrow" v-bind="play('Arrow')" />
            Bold
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  </Tooltip.Provider>
</template>
