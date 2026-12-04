import { sendMail } from "@hamur/mail/server"

export const queueWelcome = (email: string, name: string) =>
  sendMail({ to: email, subject: "Welcome to Acme", template: "Welcome", props: { name } }, { queue: true })
