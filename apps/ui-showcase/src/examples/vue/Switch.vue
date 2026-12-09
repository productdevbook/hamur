<script setup lang="ts">
import { Switch } from '@hamur/ui-vue/switch'
import { play } from '../play'
</script>

<template>
  <label class="row">
    <Switch.Root class="switch" :default-checked="true" v-bind="play('Root')">
      <Switch.Thumb class="thumb" v-bind="play('Thumb')" />
    </Switch.Root>
    Airplane mode
  </label>
</template>
