<script lang="ts">
import { createColorMode, useColorMode } from '@hamur/ui-vue/color-mode'

const colorMode = createColorMode({ storageKey: 'color-mode-toggle', darkClass: null })
</script>

<script setup lang="ts">
import { Toggle } from '@hamur/ui-vue/toggle'

const { mode, forced, setPreference } = useColorMode(colorMode)
</script>

<template>
  <div class="stack">
    <div class="row">
      <Toggle
        class="toggle"
        :pressed="mode === 'dark'"
        :disabled="forced"
        @pressed-change="(pressed: boolean) => setPreference(pressed ? 'dark' : 'light')"
      >
        Dark mode
      </Toggle>
    </div>
    <p class="color-mode-card" :data-mode="mode">
      {{ mode ? `Showing ${mode} mode` : 'Waiting for the system setting' }}
    </p>
  </div>
</template>
