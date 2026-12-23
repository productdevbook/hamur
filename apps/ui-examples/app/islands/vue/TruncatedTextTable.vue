<script setup lang="ts">
import { Tooltip } from '@hamur/ui-vue/tooltip'
import { TruncatedText } from '@hamur/ui-vue/truncated-text'

const FILES = [
  { name: 'Quarterly revenue report, northern region.pdf', key: 'upload_51Hq2eZvKYlo2C8aN4fXb7Qd' },
  { name: 'Onboarding checklist for new warehouse staff.docx', key: 'upload_9TmR4pLw0aXyB6uKe3NsVg1c' },
  { name: 'Logo.svg', key: 'upload_2JdF8hMq5rTzW7nCx1PbLk4y' },
]
</script>

<template>
  <Tooltip.Provider>
    <table class="truncated-text-table">
      <thead>
        <tr>
          <th scope="col">File</th>
          <th scope="col">Key</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="file in FILES" :key="file.key">
          <td>
            <a class="truncated-text-link" href="#truncated-text-table">
              <TruncatedText.Root>
                <TruncatedText.Text>{{ file.name }}</TruncatedText.Text>
                <TruncatedText.Portal>
                  <TruncatedText.Positioner :side-offset="8">
                    <TruncatedText.Popup class="truncated-text-popup" />
                  </TruncatedText.Positioner>
                </TruncatedText.Portal>
              </TruncatedText.Root>
            </a>
          </td>
          <td>
            <TruncatedText.Root truncate="middle" :end-length="4">
              <TruncatedText.Text class="truncated-text-line">{{ file.key }}</TruncatedText.Text>
              <TruncatedText.Portal>
                <TruncatedText.Positioner :side-offset="8">
                  <TruncatedText.Popup class="truncated-text-popup" />
                </TruncatedText.Positioner>
              </TruncatedText.Portal>
            </TruncatedText.Root>
          </td>
        </tr>
      </tbody>
    </table>
  </Tooltip.Provider>
</template>
