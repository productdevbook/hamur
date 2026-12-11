<script setup lang="ts">
import { Popover } from '@hamur/ui-vue/popover'

const demoPopover = Popover.createHandle<string>()

// An inline image keeps the example off the network; use your own URL in an app.
const avatar =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Crect width='48' height='48' fill='%232457d6'/%3E%3Ccircle cx='24' cy='19' r='8' fill='white'/%3E%3Cpath d='M8 48a16 16 0 0 1 32 0' fill='white'/%3E%3C/svg%3E"
</script>

<template>
  <div class="row">
    <Popover.Trigger class="button" :handle="demoPopover" payload="notifications">
      Notifications
    </Popover.Trigger>

    <Popover.Trigger class="button" :handle="demoPopover" payload="activity">
      Activity
    </Popover.Trigger>

    <Popover.Trigger class="button" :handle="demoPopover" payload="profile"
      >Profile</Popover.Trigger
    >

    <Popover.Root :handle="demoPopover" v-slot="{ payload }">
      <Popover.Portal>
        <Popover.Positioner :side-offset="8" class="popup-morph-positioner">
          <Popover.Popup class="popover popup-morph">
            <Popover.Arrow class="arrow" />

            <Popover.Viewport class="popup-morph-viewport">
              <div v-if="payload === 'notifications'" class="popover-panel">
                <Popover.Title class="popover-title">Notifications</Popover.Title>
                <Popover.Description class="muted">
                  You are all caught up. Good job!
                </Popover.Description>
              </div>
              <div v-else-if="payload === 'activity'" class="popover-panel">
                <Popover.Title class="popover-title">Activity</Popover.Title>
                <Popover.Description class="muted">
                  Nothing interesting happened recently.
                </Popover.Description>
              </div>
              <div v-else-if="payload === 'profile'" class="popover-profile">
                <Popover.Title class="popover-title">Jason Eventon</Popover.Title>
                <img :src="avatar" width="48" height="48" alt="" class="popover-profile-avatar" />
                <span class="muted">Pro plan</span>
                <div class="popover-profile-actions">
                  <a href="#top">Profile settings</a>
                  <a href="#top">Log out</a>
                </div>
              </div>
            </Popover.Viewport>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  </div>
</template>
