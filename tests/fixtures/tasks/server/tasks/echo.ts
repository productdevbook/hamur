import { defineTask } from "hamur/server"

export default defineTask({
  description: "Echo the payload",
  run: (payload: { a: number }) => payload,
})
