<script setup lang="ts">
import { Tooltip } from '@hamur/ui-vue/tooltip'

const demoTooltip = Tooltip.createHandle()
</script>

<template>
  <Tooltip.Provider>
    <Tooltip.Trigger class="icon-square" :handle="demoTooltip" aria-label="Delete">
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        stroke-linejoin="round"
        aria-hidden="true"
        style="display: block"
      >
        <path stroke-linecap="square" d="M2.5 4h11" />
        <path stroke-linecap="round" d="M6.5 4V3c0-.82843.67157-1.5 1.5-1.5s1.5.67157 1.5 1.5v1" />
        <path
          stroke-linecap="square"
          d="m3.5 4 .87069 9.1422c.07332.7699.7199 1.3578 1.49324 1.3578h4.27217c.7733 0 1.4199-.5879 1.4932-1.3578L12.5 4"
        />
      </svg>
    </Tooltip.Trigger>

    <Tooltip.Root :handle="demoTooltip">
      <Tooltip.Portal>
        <Tooltip.Positioner :side-offset="11">
          <Tooltip.Popup class="tooltip">
            <Tooltip.Arrow class="arrow" />
            Delete
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  </Tooltip.Provider>
</template>
