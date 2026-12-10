<script setup lang="ts">
import { ref } from 'vue'
import { AgentAvatar } from '@hamur/ui-vue/agent-avatar'
import { play } from '../play'

const states = ['idle', 'listening', 'thinking', 'working', 'speaking', 'done', 'error', 'asleep']
const state = ref('thinking')
</script>

<template>
  <div class="stack">
    <div class="agent-avatar-card">
      <AgentAvatar.Root
        class="agent-avatar"
        :state="state"
        name="Researcher"
        :announce="false"
        v-bind="play('Root')"
      >
        <AgentAvatar.Face class="agent-avatar-face" v-bind="play('Face')" />
      </AgentAvatar.Root>
      <p class="muted agent-avatar-name">Researcher · {{ state }}</p>
    </div>
    <div class="agent-avatar-buttons">
      <button
        v-for="next in states"
        :key="next"
        type="button"
        class="button"
        :aria-pressed="state === next"
        @click="state = next"
      >
        {{ next }}
      </button>
    </div>
  </div>
</template>
