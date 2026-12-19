<script setup lang="ts">
import { ref } from 'vue'
import { BottomNavigation } from '@hamur/ui-vue/bottom-navigation'
import { play } from './_play'

const ICONS = {
  home: 'M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4z',
  search: 'M7 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM10.8 10.8 14 14',
  inbox: 'M2 9.5h3.5l1 2h3l1-2H14M2 9.5 4 3h8l2 6.5V13H2z',
  user: 'M8 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM2.5 13.5c.5-2.5 2.5-4 5.5-4s5 1.5 5.5 4',
}

const DESTINATIONS = [
  { href: '#home', label: 'Home', icon: ICONS.home, active: false },
  { href: '#search', label: 'Search', icon: ICONS.search, active: false },
  { href: '#inbox', label: 'Inbox', icon: ICONS.inbox, active: true },
  { href: '#profile', label: 'Profile', icon: ICONS.user, active: false },
]

const THREAD = [
  { text: 'Morning! Did you see the new timetable?', own: false },
  { text: 'Not yet. Is the 6:40 train gone?', own: true },
  { text: 'Yes, they moved it to 6:55.', own: false },
  { text: 'Fine, that gives us more time.', own: true },
  { text: 'Are we still meeting at the station?', own: false },
  { text: 'Yes, 6:30 at the main entrance.', own: true },
  { text: 'Good. I will bring the tickets.', own: false },
  { text: 'Perfect. Is the café there open?', own: true },
  { text: 'It closes at seven, so we have time.', own: false },
  { text: 'Then coffee first.', own: true },
  { text: 'Deal. The train is on platform 4.', own: false },
  { text: 'Got it. See you soon.', own: true },
  { text: 'Running two minutes late.', own: false },
  { text: 'No problem, I am already here.', own: true },
]

const page = ref<HTMLElement | null>(null)
const messages = ref(THREAD)

function send(event: Event) {
  const form = event.currentTarget as HTMLFormElement
  const text = String(new FormData(form).get('message') ?? '').trim()
  if (text) messages.value = [...messages.value, { text, own: true }]
  form.reset()
}
</script>

<template>
  <div class="bottom-navigation-phone bottom-navigation-chat">
    <div
      ref="page"
      class="bottom-navigation-messages"
      role="log"
      aria-label="Messages"
      tabindex="0"
    >
      <div class="bottom-navigation-thread">
        <p
          v-for="(message, index) in messages"
          :key="index"
          :class="['bottom-navigation-message', { 'bottom-navigation-message-own': message.own }]"
        >
          {{ message.text }}
        </p>
      </div>
    </div>
    <form class="bottom-navigation-composer" @submit.prevent="send">
      <input
        class="input"
        name="message"
        aria-label="Message"
        placeholder="Message"
        autocomplete="off"
      />
      <button type="submit" class="button">Send</button>
    </form>
    <BottomNavigation.Root
      class="bottom-navigation"
      aria-label="Main"
      collapse-on-scroll="up"
      :scroll-container="page"
      v-bind="play('Root')"
    >
      <BottomNavigation.List class="bottom-navigation-list" v-bind="play('List')">
        <BottomNavigation.Item
          v-for="entry in DESTINATIONS"
          :key="entry.href"
          class="bottom-navigation-item"
          v-bind="play('Item')"
        >
          <BottomNavigation.Link
            class="bottom-navigation-link"
            :href="entry.href"
            :active="entry.active"
            v-bind="play('Link')"
          >
            <BottomNavigation.Icon class="bottom-navigation-icon" v-bind="play('Icon')">
              <svg class="bottom-navigation-svg" viewBox="0 0 16 16" aria-hidden="true">
                <path :d="entry.icon" />
              </svg>
            </BottomNavigation.Icon>
            <BottomNavigation.Label class="bottom-navigation-label" v-bind="play('Label')">{{
              entry.label
            }}</BottomNavigation.Label>
          </BottomNavigation.Link>
        </BottomNavigation.Item>
      </BottomNavigation.List>
    </BottomNavigation.Root>
  </div>
</template>
