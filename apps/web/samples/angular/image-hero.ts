import { Component } from "@angular/core"
import { Img, Picture } from "@hamur/image/angular"

@Component({
  imports: [Img, Picture],
  template: `<main>
    <img hamurImg src="/photos/a.jpg" [width]="1200" sizes="100vw md:50vw" alt="A lake at dawn" preload />
    <hamur-picture src="/photos/b.png" [width]="600" [format]="['avif', 'webp']" alt="" />
  </main>`,
})
export default class Home {}
