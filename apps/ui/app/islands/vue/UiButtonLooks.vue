<script setup lang="ts">
import { Button } from '@hamur/ui/vue/button'
import { ref } from 'vue'

const looks = [
  ['default', 'Send invite'],
  ['outline', 'Export'],
  ['secondary', 'Save draft'],
  ['ghost', 'Cancel'],
  ['destructive', 'Remove'],
  ['link', 'Read more'],
] as const
const sizes = ['xs', 'sm', 'default', 'lg'] as const
const icons = ['icon-xs', 'icon-sm', 'icon', 'icon-lg'] as const
const pressed = ref('Nothing pressed yet')
</script>

<template>
  <div class="grid w-full gap-4">
    <div class="overflow-x-auto p-1">
      <table class="mx-auto text-sm">
        <thead>
          <tr>
            <td />
            <th
              v-for="[variant] in looks"
              :key="variant"
              scope="col"
              class="px-3 py-1 font-medium text-muted-foreground"
            >
              {{ variant }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="size in sizes" :key="size">
            <th scope="row" class="px-3 font-medium text-muted-foreground">{{ size }}</th>
            <td v-for="[variant, text] in looks" :key="variant" class="px-3 py-2 text-center">
              <Button
                :variant="variant"
                :size="size"
                @click="pressed = `${text}, ${variant}, ${size}`"
              >
                {{ text }}
              </Button>
            </td>
          </tr>
          <tr>
            <th scope="row" class="px-3 font-medium text-muted-foreground">icon</th>
            <td v-for="[variant] in looks" :key="variant" class="px-3 py-2 text-center">
              <Button
                :variant="variant"
                size="icon"
                :aria-label="`Add, ${variant}`"
                @click="pressed = `Add, ${variant}, icon`"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  aria-hidden="true"
                >
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </Button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="flex flex-wrap items-center justify-center gap-3">
      <Button
        v-for="size in icons"
        :key="size"
        variant="outline"
        :size="size"
        :aria-label="`Add, ${size}`"
        @click="pressed = `Add, outline, ${size}`"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
      </Button>
      <Button disabled>Disabled</Button>
      <p role="status" class="min-w-52 text-sm font-medium">{{ pressed }}</p>
    </div>
  </div>
</template>
