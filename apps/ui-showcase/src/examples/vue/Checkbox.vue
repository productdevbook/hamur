<script setup lang="ts">
import { ref } from 'vue'
import { Checkbox } from '@hamur/ui-vue/checkbox'
import { play } from '../play'

const accepted = ref(false)
</script>

<template>
  <div class="stack">
    <label class="row">
      <Checkbox.Root
        class="checkbox"
        @checked-change="(next: boolean) => (accepted = next)"
        v-bind="play('Root')"
      >
        <Checkbox.Indicator class="checkbox-indicator" v-bind="play('Indicator')"
          >✓</Checkbox.Indicator
        >
      </Checkbox.Root>
      Accept the terms
    </label>
    <label class="row">
      <Checkbox.Root class="checkbox" :default-checked="true" v-bind="play('Root')">
        <Checkbox.Indicator class="checkbox-indicator" v-bind="play('Indicator')"
          >✓</Checkbox.Indicator
        >
      </Checkbox.Root>
      Send me updates
    </label>
    <label class="row">
      <Checkbox.Root class="checkbox" disabled v-bind="play('Root')">
        <Checkbox.Indicator class="checkbox-indicator" v-bind="play('Indicator')"
          >✓</Checkbox.Indicator
        >
      </Checkbox.Root>
      Disabled
    </label>
    <p class="muted">The terms are {{ accepted ? 'accepted' : 'not accepted' }}</p>
  </div>
</template>
