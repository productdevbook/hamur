<script setup lang="ts">
import { Popover } from '@hamur/ui-vue/popover'
import { TruncatedText } from '@hamur/ui-vue/truncated-text'

const RECORDS = [
  'Annual report of the cooperative, with the auditor’s notes',
  'Delivery schedule for the week after the public holiday',
  'Minutes of the residents’ meeting about the new courtyard',
]
</script>

<template>
  <ul class="truncated-text-records">
    <li v-for="record in RECORDS" :key="record" class="truncated-text-record">
      <div class="truncated-text-record-name">
        <TruncatedText.Root>
          <TruncatedText.Text class="truncated-text-line">{{ record }}</TruncatedText.Text>
          <TruncatedText.Portal>
            <TruncatedText.Positioner :side-offset="8">
              <TruncatedText.Popup class="truncated-text-popup" />
            </TruncatedText.Positioner>
          </TruncatedText.Portal>
        </TruncatedText.Root>
      </div>
      <Popover.Root>
        <Popover.Trigger class="button" :aria-label="`Details of ${record}`">Details</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner :side-offset="8">
            <Popover.Popup class="truncated-text-popup truncated-text-record-popup">
              <Popover.Title class="popover-title">Full name</Popover.Title>
              <Popover.Description class="muted">{{ record }}</Popover.Description>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </li>
  </ul>
</template>
