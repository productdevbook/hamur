<script setup lang="ts">
import { Stepper } from '@hamur/ui-vue/stepper'
import { play } from './_play'

const steps = [
  {
    value: 'repository',
    title: 'Create a repository',
    description: 'Name it and choose who can see it',
    body: 'A public repository named analytical-engine.',
  },
  {
    value: 'readme',
    title: 'Add a README',
    description: 'Say what the project does',
    body: 'A README with a title and one paragraph.',
  },
  {
    value: 'collaborators',
    title: 'Invite collaborators',
    description: 'You can do this later',
    body: 'No one invited yet.',
    optional: true,
  },
]
</script>

<template>
  <Stepper.Root
    class="stepper"
    orientation="vertical"
    default-value="repository"
    v-bind="play('Root')"
  >
    <Stepper.List class="stepper-list" aria-label="New repository" v-bind="play('List')">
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
          <span class="stepper-text">
            <Stepper.Title class="stepper-title" v-bind="play('Title')">{{
              step.title
            }}</Stepper.Title>
            <Stepper.Description class="stepper-description" v-bind="play('Description')">{{
              step.description
            }}</Stepper.Description>
          </span>
        </Stepper.Trigger>
        <Stepper.Separator
          v-if="index < steps.length - 1"
          class="stepper-separator"
          v-bind="play('Separator')"
        />
        <Stepper.Panel :value="step.value" class="stepper-panel" v-bind="play('Panel')">
          <p class="stepper-note">{{ step.body }}</p>
          <div class="stepper-nav">
            <Stepper.Previous v-if="index > 0" class="button" v-bind="play('Previous')"
              >Back</Stepper.Previous
            >
            <Stepper.Next v-if="index < steps.length - 1" class="button" v-bind="play('Next')"
              >Continue</Stepper.Next
            >
          </div>
        </Stepper.Panel>
      </Stepper.Item>
    </Stepper.List>
  </Stepper.Root>
</template>
