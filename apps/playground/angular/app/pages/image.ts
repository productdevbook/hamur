import { Component } from "@angular/core"
import { Img, Picture } from "@hamur/image/angular"

@Component({
  imports: [Img, Picture],
  template: `<main>
    <h1>Image</h1>
    <img hamurImg src="/hero.png" alt="A gradient" [width]="320" [height]="180" sizes="100vw md:50vw" />
    <hamur-picture
      src="/hero.png"
      alt="The same gradient as a picture"
      [width]="320"
      [height]="180"
      [format]="['webp']"
    />
  </main>`,
})
export default class Image {}
