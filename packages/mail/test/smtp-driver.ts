import { createSmtp, type SmtpOptions } from "../src/smtp/client.ts"
import { platformConnect } from "../src/smtp/sockets.ts"
import { outgoing } from "./outgoing.ts"

/** Sends `bodies` one after another on the runtime that runs this file and prints each result. */
export interface DriverInput {
  options: Omit<SmtpOptions, "credentials">
  credentials?: { user: string; password: string }
  bodies: string[]
}

const { options, credentials, bodies } = JSON.parse(process.env.SMTP_DRIVER!) as DriverInput
const sender = createSmtp({ ...options, ...(credentials ? { credentials: () => credentials } : {}) }, platformConnect)
const results: string[] = []
for (const body of bodies) {
  results.push(
    await sender.send(outgoing(body)).then(
      () => "sent",
      (error: Error) => error.message,
    ),
  )
}
console.log(JSON.stringify(results))
