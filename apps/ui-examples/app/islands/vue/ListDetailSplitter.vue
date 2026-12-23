<script setup lang="ts">
import { computed, ref } from 'vue'
import { ListDetail } from '@hamur/ui-vue/list-detail'
import { Splitter } from '@hamur/ui-vue/splitter'
import { play } from './_play'

const MAILS = [
  {
    id: 'ada',
    sender: 'Ada Lovelace',
    subject: 'Engine notes',
    text: 'The notes on the engine are ready. Read the last table first.',
  },
  {
    id: 'grace',
    sender: 'Grace Hopper',
    subject: 'Found the fault',
    text: 'It was a moth in a relay. It is taped into the log book now.',
  },
  {
    id: 'alan',
    sender: 'Alan Turing',
    subject: 'Lunch on Friday',
    text: 'Friday at one, the usual table. Bring the chess set.',
  },
]

const value = ref<string | null>(null)
const mail = computed(() => MAILS.find((entry) => entry.id === value.value))
</script>

<template>
  <div class="list-detail-box">
    <ListDetail.Root
      class="list-detail"
      :value="value"
      @value-change="(next: string | null) => (value = next)"
      v-bind="play('Root')"
    >
      <Splitter.Root class="list-detail-splitter">
        <Splitter.Panel
          value="list"
          aria-label="Messages"
          default-size="220px"
          min-size="160px"
          max-size="320px"
          class="list-detail-list-panel"
        >
          <ListDetail.List class="list-detail-list" v-bind="play('List')">
            <ul class="list-detail-rows">
              <li v-for="entry in MAILS" :key="entry.id">
                <ListDetail.Item class="list-detail-item" :value="entry.id" v-bind="play('Item')">
                  <span class="list-detail-sender">{{ entry.sender }}</span>
                  <span class="list-detail-subject">{{ entry.subject }}</span>
                </ListDetail.Item>
              </li>
            </ul>
          </ListDetail.List>
        </Splitter.Panel>
        <Splitter.Separator class="list-detail-separator" />
        <Splitter.Panel value="detail" aria-label="Message" class="list-detail-detail-panel">
          <ListDetail.Detail class="list-detail-detail" v-bind="play('Detail')">
            <ListDetail.Back class="list-detail-back" v-bind="play('Back')"> Back </ListDetail.Back>
            <template v-if="mail">
              <ListDetail.Title class="list-detail-title" v-bind="play('Title')">
                {{ mail.subject }}
              </ListDetail.Title>
              <p class="list-detail-body">{{ mail.text }}</p>
            </template>
            <ListDetail.Empty class="list-detail-empty" v-bind="play('Empty')">
              Pick a message.
            </ListDetail.Empty>
          </ListDetail.Detail>
        </Splitter.Panel>
      </Splitter.Root>
    </ListDetail.Root>
  </div>
</template>
