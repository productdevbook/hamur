<script setup lang="ts">
import { h, ref, type FunctionalComponent } from 'vue'
import { Button } from '@/components/ui/button'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer'

const Icon: FunctionalComponent = (_, { slots }) =>
  h(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 2,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    slots.default?.(),
  )

const outline = h(Button, { variant: 'outline' })
const goal = ref(350)

function onClick(adjustment: number) {
  goal.value = Math.max(200, Math.min(400, goal.value + adjustment))
}
</script>

<template>
  <Drawer>
    <DrawerTrigger :render="outline">Open Drawer</DrawerTrigger>
    <DrawerContent>
      <div class="mx-auto w-full max-w-sm">
        <DrawerHeader>
          <DrawerTitle>Move Goal</DrawerTitle>
          <DrawerDescription>Set your daily activity goal.</DrawerDescription>
        </DrawerHeader>
        <div class="p-4 pb-0">
          <div class="flex items-center justify-center gap-2">
            <Button
              variant="outline"
              size="icon"
              class="size-8 shrink-0 rounded-full"
              :disabled="goal <= 200"
              @click="onClick(-10)"
            >
              <Icon>
                <path d="M5 12h14" />
              </Icon>
              <span class="sr-only">Decrease</span>
            </Button>
            <div class="flex-1 text-center">
              <div class="text-7xl font-bold tracking-tighter">{{ goal }}</div>
              <div class="text-[0.70rem] text-muted-foreground uppercase">Calories/day</div>
            </div>
            <Button
              variant="outline"
              size="icon"
              class="size-8 shrink-0 rounded-full"
              :disabled="goal >= 400"
              @click="onClick(10)"
            >
              <Icon>
                <path d="M5 12h14" />
                <path d="M12 5v14" />
              </Icon>
              <span class="sr-only">Increase</span>
            </Button>
          </div>
        </div>
        <DrawerFooter>
          <Button>Submit</Button>
          <DrawerClose :render="outline">Cancel</DrawerClose>
        </DrawerFooter>
      </div>
    </DrawerContent>
  </Drawer>
</template>
