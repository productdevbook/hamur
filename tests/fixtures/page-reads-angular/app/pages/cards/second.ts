import { Component } from "@angular/core"
import { injectData, read } from "@hamur/adapter-angular"
import { getPost } from "#server"
import PostCard from "../../components/PostCard.ts"

export const meta = { layout: false }

export const reads = { post: read(getPost, { id: "second", view: "full" }) }

@Component({
  imports: [PostCard],
  template: `<post-card [post]="data().post" />`,
})
export default class SecondCard {
  readonly data = injectData(reads)
}
