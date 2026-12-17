<script setup lang="ts">
import { ref } from 'vue'
import { AgentAvatar, AgentAvatarFace } from '@hamur/ui/vue/agent-avatar'
import { Button } from '@hamur/ui/vue/button'

const states = ['idle', 'listening', 'thinking', 'working', 'speaking', 'done', 'error', 'asleep']
const state = ref('thinking')
</script>

<template>
  <div class="flex flex-col items-center gap-4">
    <AgentAvatar :state="state" name="Researcher" :announce="false">
      <AgentAvatarFace />
    </AgentAvatar>
    <p class="text-sm text-muted-foreground">Researcher · {{ state }}</p>
    <div class="flex flex-wrap justify-center gap-2">
      <Button
        v-for="next in states"
        :key="next"
        size="sm"
        :variant="state === next ? 'default' : 'outline'"
        :aria-pressed="state === next"
        @click="state = next"
      >
        {{ next }}
      </Button>
    </div>
  </div>
</template>
