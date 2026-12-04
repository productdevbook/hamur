import { Component, input, type Type } from "@angular/core"
import { NgComponentOutlet } from "@angular/common"

@Component({
  imports: [NgComponentOutlet],
  template: `<main>
    <ng-container *ngComponentOutlet="type(); inputs: inputs()" />
    @if (second()) {
      <ng-container *ngComponentOutlet="type(); inputs: second()" />
    }
  </main>`,
})
export default class OutletHost {
  readonly type = input.required<Type<unknown>>()
  readonly inputs = input<Record<string, unknown>>()
  readonly second = input<Record<string, unknown>>()
}
