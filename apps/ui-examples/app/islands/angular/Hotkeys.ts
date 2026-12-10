import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core'
import { getHotkeyKeys, registerHotkey } from '@hamur/ui-angular/hotkeys'

const glyphs: Record<string, string> = { Meta: '⌘', Control: 'Ctrl' }
const keys = getHotkeyKeys('Mod+S')[0]
const shortcut = keys.map((key) => glyphs[key] ?? key).join(keys.includes('Meta') ? '' : '+')

@Component({
  selector: 'hotkeys-example',
  template: `
    <div class="stack">
      <div class="row">
        <button #button class="button" type="button" (click)="save()">
          Save <kbd aria-hidden="true">{{ shortcut }}</kbd>
        </button>
      </div>
      <p class="muted">Saved {{ count() }} times</p>
    </div>
  `,
})
export default class Example {
  readonly shortcut = shortcut
  readonly count = signal(0)
  private readonly button = viewChild.required<ElementRef<HTMLButtonElement>>('button')

  constructor() {
    const destroyRef = inject(DestroyRef)
    afterNextRender(() => {
      const release = registerHotkey('Mod+S', () => this.save(), {
        control: this.button().nativeElement,
      })
      destroyRef.onDestroy(release)
    })
  }

  save() {
    this.count.update((value) => value + 1)
  }
}
