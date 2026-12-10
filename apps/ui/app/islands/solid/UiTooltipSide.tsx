import { Button } from '@hamur/ui/solid/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@hamur/ui/solid/tooltip'
import { For } from 'solid-js'

const sides = ['left', 'top', 'bottom', 'right'] as const

export default function TooltipSide() {
  return (
    <div class="flex flex-wrap gap-2">
      <For each={sides}>
        {(side) => (
          <Tooltip>
            <TooltipTrigger
              render={(props) => <Button variant="outline" class="w-fit capitalize" {...props} />}
            >
              {side}
            </TooltipTrigger>
            <TooltipContent side={side}>
              <p>Add to library</p>
            </TooltipContent>
          </Tooltip>
        )}
      </For>
    </div>
  )
}
