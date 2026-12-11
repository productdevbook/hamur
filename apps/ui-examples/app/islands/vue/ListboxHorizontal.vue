<script setup lang="ts">
import { Listbox } from '@hamur/ui-vue/listbox'
import { play } from './_play'

const sizes = ['XS', 'S', 'M', 'L', 'XL']
</script>

<template>
  <div class="field">
    <div id="listbox-size-label" class="listbox-label">Size</div>
    <Listbox.Root
      class="listbox listbox-horizontal"
      orientation="horizontal"
      default-value="M"
      aria-labelledby="listbox-size-label"
      v-bind="play('Root')"
    >
      <Listbox.Item
        v-for="size in sizes"
        :key="size"
        :value="size"
        class="listbox-chip"
        v-bind="play('Item')"
      >
        <Listbox.ItemText v-bind="play('ItemText')">{{ size }}</Listbox.ItemText>
      </Listbox.Item>
    </Listbox.Root>
    <p class="muted">The left and right arrow keys move focus; right to left mirrors them.</p>
  </div>
</template>
