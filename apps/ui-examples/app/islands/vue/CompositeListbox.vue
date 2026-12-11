<script setup lang="ts">
import { ref } from 'vue'
import { Composite } from '@hamur/ui-vue/composite'

const fruits = ['Apple', 'Apricot', 'Banana', 'Cherry', 'Grape', 'Lemon', 'Mango']
const selected = ref(fruits[0])
</script>

<template>
  <div class="stack">
    <Composite.Root
      class="composite-list"
      role="listbox"
      aria-label="Fruit"
      orientation="vertical"
      loop-focus
      typeahead
      enable-home-and-end-keys
      @highlighted-index-change="
        (index, eventDetails) => {
          if (eventDetails.reason === 'keyboard') selected = fruits[index]
        }
      "
    >
      <Composite.Item
        v-for="fruit in fruits"
        :key="fruit"
        class="composite-option"
        role="option"
        :aria-selected="selected === fruit"
        @click="selected = fruit"
      >
        {{ fruit }}
      </Composite.Item>
    </Composite.Root>
    <p class="muted">Selected: {{ selected }}</p>
  </div>
</template>
