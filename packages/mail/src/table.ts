export interface TransportRow {
  /** The keys the transport takes besides `type`. */
  keys: readonly string[]
  required: readonly string[]
  /** The keys that must be `env("NAME")`. */
  secret: readonly string[]
}

/** Every transport, in the order its name is listed in a message; adding one starts here and in `MailTransportFields`. */
export const TRANSPORT_TABLE = {
  smtp: { keys: ["host", "port", "secure", "user", "password"], required: [], secret: ["password"] },
  resend: { keys: ["apiKey"], required: ["apiKey"], secret: ["apiKey"] },
  postmark: { keys: ["serverToken", "messageStream"], required: ["serverToken"], secret: ["serverToken"] },
  sendgrid: { keys: ["apiKey"], required: ["apiKey"], secret: ["apiKey"] },
  mailgun: { keys: ["apiKey", "domain", "region"], required: ["apiKey", "domain"], secret: ["apiKey"] },
  ses: {
    keys: ["region", "accessKeyId", "secretAccessKey"],
    required: ["region", "accessKeyId", "secretAccessKey"],
    secret: ["accessKeyId", "secretAccessKey"],
  },
  cloudflare: { keys: ["binding"], required: ["binding"], secret: [] },
  outbox: { keys: ["dir"], required: [], secret: [] },
} as const satisfies Record<string, TransportRow>

export type MailTransportType = keyof typeof TRANSPORT_TABLE

export const TRANSPORTS = Object.keys(TRANSPORT_TABLE) as MailTransportType[]
