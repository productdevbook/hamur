<script setup lang="ts">
import { ref } from 'vue'
import { Composite } from '@hamur/ui-vue/composite'

const plans = ['Free', 'Pro', 'Team', 'Enterprise']
const index = ref(0)
const reason = ref('none yet')
const plan = ref(plans[0])
</script>

<template>
  <div class="stack">
    <Composite.Root
      v-model:highlighted-index="index"
      class="composite-radios"
      role="radiogroup"
      aria-label="Plan"
      @highlighted-index-change="
        (next, eventDetails) => {
          reason = eventDetails.reason
          if (eventDetails.reason === 'keyboard') plan = plans[next]
        }
      "
    >
      <Composite.Item
        v-for="name in plans"
        :key="name"
        class="composite-radio"
        role="radio"
        :aria-checked="plan === name"
        @click="plan = name"
      >
        {{ name }}
      </Composite.Item>
    </Composite.Root>
    <p class="muted">Active index: {{ index }} · reason: {{ reason }}</p>
    <p class="muted">Plan: {{ plan }}</p>
  </div>
</template>
