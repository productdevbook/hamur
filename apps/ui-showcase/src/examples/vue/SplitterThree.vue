<script setup lang="ts">
import { Splitter } from '@hamur/ui-vue/splitter'
</script>

<template>
  <Splitter.Root class="splitter">
    <Splitter.Panel
      value="inbox"
      aria-labelledby="splitter-three-inbox"
      :default-size="25"
      :min-size="20"
      :max-size="40"
      class="splitter-panel"
    >
      <div class="splitter-pane">
        <h3 id="splitter-three-inbox" class="splitter-pane-title">Inbox</h3>
        <p class="muted">20% to 40%</p>
      </div>
    </Splitter.Panel>
    <Splitter.Separator class="splitter-separator" />
    <Splitter.Panel
      value="message"
      aria-labelledby="splitter-three-message"
      :min-size="30"
      class="splitter-panel"
    >
      <div class="splitter-pane">
        <h3 id="splitter-three-message" class="splitter-pane-title">Message</h3>
        <p class="muted">At least 30%</p>
      </div>
    </Splitter.Panel>
    <Splitter.Separator class="splitter-separator" />
    <Splitter.Panel
      value="details"
      aria-labelledby="splitter-three-details"
      :default-size="25"
      :min-size="15"
      :max-size="30"
      class="splitter-panel"
    >
      <div class="splitter-pane">
        <h3 id="splitter-three-details" class="splitter-pane-title">Details</h3>
        <p class="muted">15% to 30%</p>
      </div>
    </Splitter.Panel>
  </Splitter.Root>
</template>
