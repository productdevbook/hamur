import { definePlugin, definePayloadReducer, definePayloadReviver } from "hamur/app"
import { Tag } from "../../shared/money.ts"

export default definePlugin((app) => {
  definePayloadReducer(app, "Tag", (value) => value instanceof Tag && value.label)
  definePayloadReviver(app, "Tag", (label: string) => new Tag(label))
  if (import.meta.server) app.state.set("tag", new Tag("fresh"))
})
