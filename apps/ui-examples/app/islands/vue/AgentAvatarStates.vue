<script setup lang="ts">
import { AgentAvatar } from '@hamur/ui-vue/agent-avatar'

const states = ['idle', 'listening', 'thinking', 'working', 'speaking', 'done', 'error', 'asleep']
</script>

<template>
  <div class="agent-avatar-row">
    <figure v-for="state in states" :key="state" class="agent-avatar-card">
      <AgentAvatar.Root class="agent-avatar" :state="state" :announce="false">
        <AgentAvatar.Face class="agent-avatar-face" />
      </AgentAvatar.Root>
      <figcaption class="muted">{{ state }}</figcaption>
    </figure>
  </div>
</template>
