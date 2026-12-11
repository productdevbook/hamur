<script setup lang="ts">
import { ref } from 'vue'
import { Stepper } from '@hamur/ui-vue/stepper'
import { play } from './_play'

const steps = [
  { value: 'details', title: 'Details', body: 'Name the project and pick its region.' },
  { value: 'team', title: 'Team', body: 'Invite the people who will work on it.' },
  { value: 'billing', title: 'Billing', body: 'Add a card now or later.', optional: true },
  { value: 'review', title: 'Review', body: 'Check the settings and create the project.' },
]
const value = ref('details')
</script>

<template>
  <div class="stack">
    <Stepper.Root
      v-model:value="value"
      class="stepper"
      pattern="tabs"
      :linear="false"
      v-bind="play('Root')"
    >
      <Stepper.List class="stepper-list" aria-label="New project" v-bind="play('List')">
        <Stepper.Item
          v-for="(step, index) in steps"
          :key="step.value"
          :value="step.value"
          :optional="step.optional"
          class="stepper-item"
          v-bind="play('Item')"
        >
          <Stepper.Trigger class="stepper-trigger" v-bind="play('Trigger')">
            <Stepper.Indicator class="stepper-indicator" v-bind="play('Indicator')" />
            <Stepper.Title class="stepper-title" v-bind="play('Title')">{{
              step.title
            }}</Stepper.Title>
          </Stepper.Trigger>
          <Stepper.Separator
            v-if="index < steps.length - 1"
            class="stepper-separator"
            v-bind="play('Separator')"
          />
        </Stepper.Item>
      </Stepper.List>
      <Stepper.Panel
        v-for="step in steps"
        :key="step.value"
        :value="step.value"
        class="stepper-panel"
        v-bind="play('Panel')"
        >{{ step.body }}</Stepper.Panel
      >
      <div class="stepper-nav">
        <Stepper.Previous class="button" v-bind="play('Previous')">Back</Stepper.Previous>
        <Stepper.Next class="button" v-bind="play('Next')">Continue</Stepper.Next>
      </div>
    </Stepper.Root>
    <p class="muted">Current step: {{ value }}</p>
  </div>
</template>
