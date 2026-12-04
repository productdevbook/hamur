import { redirect } from "hamur/app"
import { defineHandler } from "hamur/server"
import * as z from "zod"

export const sendContact = defineHandler({
  input: z.object({
    email: z.email("Enter an email address"),
    message: z.string("Write a message").min(10, "Write at least 10 characters"),
  }),
  handler({ email }, { event }) {
    event.log.info("contact message", { email })
    return redirect("/contact?sent")
  },
})
