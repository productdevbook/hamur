import type { OnInit } from '@angular/core'
import { DestroyRef, Directive, Injector, afterNextRender, inject } from '@angular/core'
import { drawerPrimitive, drawerVirtualKeyboard, nearestDrawer } from '@hamur/ui-dom/drawer'
import { injectRoot, instanceOf } from '../internals/primitive'

/**
 * Keyboard-aware focus and scroll handling for bottom-sheet drawers with form fields. Apply it to
 * an `ng-container` inside `Drawer.Root`, around the portal. It needs a `Drawer.Viewport`, which
 * hosts the `--drawer-keyboard-inset` variable.
 */
@Directive({
  selector: '[hamurDrawerVirtualKeyboardProvider]',
  exportAs: 'hamurDrawerVirtualKeyboardProvider',
})
export class DrawerVirtualKeyboardProvider implements OnInit {
  private readonly root = injectRoot(drawerPrimitive)
  private readonly destroy = inject(DestroyRef)
  private readonly injector = inject(Injector)

  ngOnInit() {
    const instance = nearestDrawer(instanceOf(this.root))
    if (!instance) {
      throw new Error(
        'Base UI: DrawerRootContext is missing. Drawer parts must be placed within <Drawer.Root>.',
      )
    }
    const keyboard = drawerVirtualKeyboard(instance)
    afterNextRender(() => this.destroy.onDestroy(keyboard.connect()), { injector: this.injector })
  }
}
