<script setup lang="ts">
import { Accordion } from '@hamur/ui-vue/accordion'
import { play } from '../play'

const questions = [
  {
    value: 'what',
    question: 'What is Base UI?',
    answer: 'A library of unstyled components for design systems and web apps.',
  },
  {
    value: 'start',
    question: 'How do I get started?',
    answer: 'Install the package for your framework and import the parts you need.',
  },
  {
    value: 'use',
    question: 'Can I use it for my project?',
    answer: 'Of course. It is free and open source.',
  },
]
</script>

<template>
  <Accordion.Root class="accordion" :default-value="['what']" v-bind="play('Root')">
    <Accordion.Item
      v-for="item in questions"
      :key="item.value"
      class="accordion-item"
      :value="item.value"
      v-bind="play('Item')"
    >
      <Accordion.Header class="accordion-header" v-bind="play('Header')">
        <Accordion.Trigger class="accordion-trigger" v-bind="play('Trigger')">{{
          item.question
        }}</Accordion.Trigger>
      </Accordion.Header>
      <Accordion.Panel class="accordion-panel" v-bind="play('Panel')">
        <p class="accordion-content">{{ item.answer }}</p>
      </Accordion.Panel>
    </Accordion.Item>
  </Accordion.Root>
</template>
