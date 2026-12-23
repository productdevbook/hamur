import { defineNotification } from "@hamur/notifications/server"
import { std } from "hamur/server"

export default defineNotification({
  input: std.object({ name: std.string({ min: 1 }) }),
  mail: ({ name }) => ({ subject: "Hello " + name, html: "<p>Hello</p>" }),
})
