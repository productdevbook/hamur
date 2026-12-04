import { Component } from "@angular/core"
import { NgComponentOutlet } from "@angular/common"
import Evil from "../evil.svg?component"
import Logo from "../logo.svg?component"

@Component({
  imports: [NgComponentOutlet],
  template: `<main>
    <h1>SVG</h1>
    <ng-container *ngComponentOutlet="logo; inputs: { title: 'Hamur' }" />
    <ng-container *ngComponentOutlet="logo" />
    <ng-container *ngComponentOutlet="evil" />
  </main>`,
})
export default class Svg {
  readonly logo = Logo
  readonly evil = Evil
}
