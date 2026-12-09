<script setup lang="ts">
import { Listbox } from '@hamur/ui-vue/listbox'
import { play } from '../play'

const plans = [
  { value: 'free', label: 'Free' },
  { value: 'pro', label: 'Pro' },
  { value: 'team', label: 'Team' },
]
</script>

<template>
  <div class="field">
    <div id="listbox-plan-label" class="listbox-label">Plan</div>
    <Listbox.Root
      class="listbox"
      read-only
      default-value="pro"
      aria-labelledby="listbox-plan-label"
      v-bind="play('Root')"
    >
      <Listbox.Item
        v-for="plan in plans"
        :key="plan.value"
        :value="plan.value"
        class="listbox-item"
        v-bind="play('Item')"
      >
        <Listbox.ItemIndicator class="listbox-item-indicator" v-bind="play('ItemIndicator')"
          >✓</Listbox.ItemIndicator
        >
        <Listbox.ItemText class="listbox-item-text" v-bind="play('ItemText')">{{
          plan.label
        }}</Listbox.ItemText>
      </Listbox.Item>
    </Listbox.Root>
    <p class="muted">Focus moves through the plans; the value stays Pro.</p>
  </div>
</template>
