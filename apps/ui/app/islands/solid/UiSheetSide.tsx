import { Button } from '@hamur/ui/solid/button'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@hamur/ui/solid/sheet'
import { For } from 'solid-js'

const sides = ['top', 'right', 'bottom', 'left'] as const

export default function SheetSide() {
  return (
    <div class="flex flex-wrap gap-2">
      <For each={sides}>
        {(side) => (
          <Sheet>
            <SheetTrigger
              render={(props) => <Button variant="outline" class="capitalize" {...props} />}
            >
              {side}
            </SheetTrigger>
            <SheetContent side={side}>
              <SheetHeader>
                <SheetTitle>Edit profile</SheetTitle>
                <SheetDescription>
                  Make changes to your profile here. Click save when you&apos;re done.
                </SheetDescription>
              </SheetHeader>
              <SheetFooter>
                <Button type="submit">Save changes</Button>
                <SheetClose render={(props) => <Button variant="outline" {...props} />}>
                  Cancel
                </SheetClose>
              </SheetFooter>
            </SheetContent>
          </Sheet>
        )}
      </For>
    </div>
  )
}
