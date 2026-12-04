import { definePayloadReducer, definePayloadReviver, definePlugin } from "hamur/app"

export class Tag {
  constructor(readonly name: string) {}
}

export default definePlugin((app) => {
  definePayloadReducer(app, "Tag", (value) => value instanceof Tag && value.name)
  definePayloadReviver(app, "Tag", (name: string) => new Tag(name))
})
