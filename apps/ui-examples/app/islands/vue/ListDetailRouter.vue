<script setup lang="ts">
import { computed, h, ref } from 'vue'
import { ListDetail } from '@hamur/ui-vue/list-detail'
import type { ListDetailRootChangeEventDetails } from '@hamur/ui-vue/list-detail'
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

// A router of its own, so the page's address stays; an app uses the History API or its router.
const entries = ref(['/mail'])
const path = computed(() => entries.value[entries.value.length - 1])
const value = computed(() => path.value.split('/')[2] ?? null)
const mail = computed(() => MAILS.find((entry) => entry.id === value.value))

function back() {
  entries.value = entries.value.length > 1 ? entries.value.slice(0, -1) : ['/mail']
}

function go(next: string | null, details: ListDetailRootChangeEventDetails) {
  details.event.preventDefault()
  if (next === null) back()
  else entries.value = [...entries.value, `/mail/${next}`]
}
</script>

<template>
  <div class="list-detail-box">
    <div class="list-detail-address">
      <span class="list-detail-path">{{ path }}</span>
      <button type="button" class="button" :disabled="entries.length === 1" @click="back">
        Browser back
      </button>
      <button type="button" class="button" @click="entries = ['/mail/grace']">
        Open a deep link
      </button>
    </div>
    <ListDetail.Root class="list-detail" :value="value" @value-change="go" v-bind="play('Root')">
      <ListDetail.List class="list-detail-list" v-bind="play('List')">
        <ul class="list-detail-rows">
          <li v-for="entry in MAILS" :key="entry.id">
            <ListDetail.Item
              class="list-detail-item list-detail-link"
              :value="entry.id"
              :native-button="false"
              :render="h('a', { href: `#/mail/${entry.id}` })"
              v-bind="play('Item')"
            >
              <span class="list-detail-sender">{{ entry.sender }}</span>
              <span class="list-detail-subject">{{ entry.subject }}</span>
            </ListDetail.Item>
          </li>
        </ul>
      </ListDetail.List>
      <ListDetail.Detail class="list-detail-detail" v-bind="play('Detail')">
        <ListDetail.Back
          class="list-detail-back"
          :native-button="false"
          :render="h('a', { href: '#/mail' })"
          v-bind="play('Back')"
        >
          Back
        </ListDetail.Back>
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
    </ListDetail.Root>
  </div>
</template>
