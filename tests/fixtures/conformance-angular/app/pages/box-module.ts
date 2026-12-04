import { Component } from "@angular/core"
import styles from "./box.module.css"

@Component({
  template: `<main>
    <h1 [class]="styles.box">Box module</h1>
  </main>`,
})
export default class BoxModule {
  readonly styles = styles
}
