import { Component, signal } from '@angular/core'
import { Button } from '@hamur/ui/angular/button/button'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerPortal,
  DrawerTitle,
  DrawerTrigger,
} from '@hamur/ui/angular/drawer/drawer'

@Component({
  selector: 'ui-drawer-demo',
  imports: [
    Button,
    Drawer,
    DrawerClose,
    DrawerContent,
    DrawerDescription,
    DrawerFooter,
    DrawerHeader,
    DrawerPortal,
    DrawerTitle,
    DrawerTrigger,
  ],
  template: `
    <ng-container uiDrawer>
      <button uiDrawerTrigger uiButton variant="outline">Open Drawer</button>
      <ng-template uiDrawerPortal>
        <div uiDrawerContent>
          <div class="mx-auto w-full max-w-sm">
            <div uiDrawerHeader>
              <h2 uiDrawerTitle>Move Goal</h2>
              <p uiDrawerDescription>Set your daily activity goal.</p>
            </div>
            <div class="p-4 pb-0">
              <div class="flex items-center justify-center gap-2">
                <button
                  uiButton
                  variant="outline"
                  size="icon"
                  class="size-8 shrink-0 rounded-full"
                  (click)="adjust(-10)"
                  [disabled]="goal() <= 200"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M5 12h14" />
                  </svg>
                  <span class="sr-only">Decrease</span>
                </button>
                <div class="flex-1 text-center">
                  <div class="text-7xl font-bold tracking-tighter">{{ goal() }}</div>
                  <div class="text-[0.70rem] text-muted-foreground uppercase">Calories/day</div>
                </div>
                <button
                  uiButton
                  variant="outline"
                  size="icon"
                  class="size-8 shrink-0 rounded-full"
                  (click)="adjust(10)"
                  [disabled]="goal() >= 400"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M5 12h14" />
                    <path d="M12 5v14" />
                  </svg>
                  <span class="sr-only">Increase</span>
                </button>
              </div>
            </div>
            <div uiDrawerFooter>
              <button uiButton>Submit</button>
              <button uiDrawerClose uiButton variant="outline">Cancel</button>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly goal = signal(350)

  adjust(adjustment: number) {
    this.goal.set(Math.max(200, Math.min(400, this.goal() + adjustment)))
  }
}
