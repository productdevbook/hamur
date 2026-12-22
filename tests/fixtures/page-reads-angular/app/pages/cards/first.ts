import { Component } from "@angular/core"
import { injectData, read } from "@hamur/adapter-angular"
import { getPost } from "#server"
import PostCard from "../../components/PostCard.ts"

export const meta = { layout: false }

export const reads = { post: read(getPost, { id: "first" }) }

@Component({
  imports: [PostCard],
  template: `<post-card [post]="data().post" />`,
})
export default class FirstCard {
  readonly data = injectData(reads)
}
