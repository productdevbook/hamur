import { needsSmtpUtf8 } from "../address.ts"
import { UnconfirmedError, type MailSender, type OutgoingMail } from "../transport.ts"
import type { SmtpConnect, SmtpSocket } from "./sockets.ts"

export interface SmtpOptions {
  host: string
  port: number
  secure: "tls" | "starttls" | false
  /** Read at each connection; undefined sends no AUTH. */
  credentials?: () => { user: string; password: string }
  /** Keeps one connection open between sends; false opens and closes one per send. */
  reuse: boolean
}

/** In milliseconds. */
export interface SmtpTimes {
  connect: number
  command: number
  idle: number
}

const TIMES: SmtpTimes = { connect: 10_000, command: 30_000, idle: 30_000 }
const CONTROL = /[\x00-\x1f\x7f]/
const CONTROLS = /[\x00-\x1f\x7f]+/g
const HOST_NAME = /^[A-Za-z0-9.-]+$/
const REPLY = /^([2-5]\d\d)(?:([ -])([^]*))?$/
const MAX_REPLY = 65_536
const MAX_ERROR = 500
const BODY_CHUNK = 65_536
/** The failure after the message was sent in full: no refusal, so sending again may deliver it twice. */
export const UNCONFIRMED = "the server did not confirm the message and may have accepted it"
const encoder = new TextEncoder()

interface Reply {
  code: number
  lines: string[]
}

const seconds = (ms: number): string => `${ms / 1000} s`

function base64(text: string): string {
  let binary = ""
  for (const byte of encoder.encode(text)) binary += String.fromCharCode(byte)
  return btoa(binary)
}

/** The message as the server reads it: every line end a CRLF, the last line's included. */
export function messageText(raw: string): string {
  const text = raw.replace(/\r\n|\r|\n/g, "\r\n")
  return text.endsWith("\r\n") ? text : `${text}\r\n`
}

/** RFC 5321 §4.5.2, and the line that ends the message. */
export function dataOf(raw: string): string {
  return `${messageText(raw).replace(/(^|\n)\./g, "$1..")}.\r\n`
}

class SmtpConnection {
  #socket: SmtpSocket
  #timeout: number
  #decoder = new TextDecoder()
  #text = ""
  #extensions = new Map<string, string[]>()
  #secrets: string[] = []
  #addresses: string[] = []

  constructor(socket: SmtpSocket, timeout: number) {
    this.#socket = socket
    this.#timeout = timeout
  }

  async open(options: SmtpOptions, name: string): Promise<void> {
    if (options.secure === "tls") await this.#startTls()
    this.#expect(2, await this.#within("the greeting", () => this.#reply()))
    await this.#hello(name)
    if (options.secure === "starttls") {
      if (!this.#extensions.has("STARTTLS"))
        throw new Error(
          `${options.host}:${options.port} did not offer STARTTLS; refusing to send credentials in clear text`,
        )
      await this.#command("STARTTLS", "STARTTLS")
      await this.#startTls()
      await this.#hello(name)
    }
    if (options.credentials) await this.#login(options.credentials())
  }

  /** True when a kept connection holds no bytes of before and the server still answers on it. */
  async reset(): Promise<boolean> {
    this.#socket.hold?.(true)
    try {
      if (this.#text !== "" || this.#socket.stale?.()) throw new Error("bytes arrived while the connection was idle")
      await this.#command("RSET", "RSET")
      return true
    } catch {
      this.close()
      return false
    }
  }

  async deliver(mail: OutgoingMail): Promise<void> {
    const { from, to, cc, bcc, replyTo } = mail.message
    const international = [from, ...to, ...cc, ...bcc, ...(replyTo ? [replyTo] : [])].find(needsSmtpUtf8)
    if (international && !this.#extensions.has("SMTPUTF8"))
      throw new Error(`the server does not offer SMTPUTF8, needed for ${JSON.stringify(international.address)}`)
    this.#addresses = [mail.envelope.from, ...mail.envelope.to]
    await this.#command("MAIL", `MAIL FROM:<${mail.envelope.from}>${international ? " SMTPUTF8" : ""}`)
    for (const address of mail.envelope.to) await this.#command("RCPT", `RCPT TO:<${address}>`)
    await this.#command("DATA", "DATA", 3)
    const bytes = encoder.encode(dataOf(mail.raw))
    const write = (from: number, to?: number) =>
      this.#within("the message", () => this.#socket.write(bytes.subarray(from, to)))
    let at = 0
    for (; at + BODY_CHUNK < bytes.length; at += BODY_CHUNK) await write(at, at + BODY_CHUNK)
    this.#expect(2, await this.#confirm(() => write(at)))
  }

  /** Sends the end of the message; from there on, a lost connection leaves open whether the server accepted it. */
  async #confirm(finish: () => Promise<void>): Promise<Reply> {
    try {
      await finish()
      return await this.#within("the message", () => this.#reply())
    } catch (cause) {
      throw new UnconfirmedError(UNCONFIRMED, { cause })
    }
  }

  /** Leaves the connection open without keeping the process running. */
  rest(): void {
    this.#socket.hold?.(false)
  }

  async quit(): Promise<void> {
    try {
      await this.#within("QUIT", () => this.#socket.write(encoder.encode("QUIT\r\n")))
      this.#socket.end()
    } catch {
      this.close()
    }
  }

  close(): void {
    this.#socket.close()
  }

  async #startTls(): Promise<void> {
    this.#socket = await this.#within("the TLS handshake", () => this.#socket.startTls())
    // What arrived before the handshake was not protected by it (RFC 3207 §4.2).
    this.#text = ""
    this.#decoder = new TextDecoder()
    this.#extensions.clear()
  }

  async #hello(name: string): Promise<void> {
    const { lines } = await this.#command("EHLO", `EHLO ${name}`)
    this.#extensions = new Map(
      lines.slice(1).map((line) => {
        const [keyword = "", ...values] = line.trim().toUpperCase().split(/\s+/)
        return [keyword, values]
      }),
    )
  }

  async #login({ user, password }: { user: string; password: string }): Promise<void> {
    const plain = base64(`\0${user}\0${password}`)
    this.#secrets = [user, password, plain, base64(user), base64(password)]
    const mechanisms = this.#extensions.get("AUTH") ?? []
    if (mechanisms.includes("PLAIN")) {
      await this.#command("AUTH", `AUTH PLAIN ${plain}`)
    } else if (mechanisms.includes("LOGIN")) {
      await this.#command("AUTH", "AUTH LOGIN", 3)
      await this.#command("AUTH", base64(user), 3)
      await this.#command("AUTH", base64(password))
    } else throw new Error("the server offers neither AUTH PLAIN nor AUTH LOGIN")
  }

  /** `verb` names the command in a timeout; `line` may hold a secret and never reaches an error. */
  async #command(verb: string, line: string, expected: 2 | 3 = 2): Promise<Reply> {
    if (CONTROL.test(line)) throw new Error(`the ${verb} command holds a line break`)
    const reply = await this.#within(verb, async () => {
      await this.#socket.write(encoder.encode(`${line}\r\n`))
      return this.#reply()
    })
    return this.#expect(expected, reply)
  }

  #expect(expected: 2 | 3, reply: Reply): Reply {
    if (Math.floor(reply.code / 100) === expected) return reply
    throw new Error(`${reply.code} ${this.#shown(reply.lines.join(" "))}`.trim())
  }

  /** The server's text, without the credentials and addresses a server repeats in it. */
  #shown(text: string): string {
    const hidden = [...this.#secrets, ...this.#addresses].filter(Boolean).sort((a, b) => b.length - a.length)
    let shown = text
    if (hidden.length) {
      const any = hidden.map((value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")
      shown = shown.replace(new RegExp(any, "gi"), "…")
    }
    return shown.replace(CONTROLS, " ").slice(0, MAX_ERROR)
  }

  async #reply(): Promise<Reply> {
    const lines: string[] = []
    let size = 0
    while (true) {
      const line = await this.#line()
      const match = REPLY.exec(line)
      size += line.length
      if (!match || size > MAX_REPLY) throw new Error("the server sent something that is not an SMTP reply")
      lines.push(match[3] ?? "")
      if (match[2] !== "-") return { code: Number(match[1]), lines }
    }
  }

  async #line(): Promise<string> {
    while (true) {
      const end = this.#text.indexOf("\n")
      if (end >= 0) {
        const line = this.#text.slice(0, end).replace(/\r$/, "")
        this.#text = this.#text.slice(end + 1)
        return line
      }
      if (this.#text.length > MAX_REPLY) throw new Error("the server sent something that is not an SMTP reply")
      const chunk = await this.#socket.read()
      if (!chunk) throw new Error("the server closed the connection")
      this.#text += this.#decoder.decode(chunk, { stream: true })
    }
  }

  async #within<T>(what: string, work: () => Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error(`the server did not answer ${what} within ${seconds(this.#timeout)}`))
        this.close()
      }, this.#timeout)
    })
    try {
      return await Promise.race([work(), late])
    } finally {
      clearTimeout(timer)
    }
  }
}

async function connectWithin(options: SmtpOptions, connect: SmtpConnect, ms: number): Promise<SmtpSocket> {
  const { host, port } = options
  const abort = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`${host}:${port} did not accept a connection within ${seconds(ms)}`))
      abort.abort()
    }, ms)
  })
  try {
    return await Promise.race([connect({ host, port }, abort.signal), late])
  } finally {
    clearTimeout(timer)
  }
}

/** One SMTP transaction per message; with `reuse` one idle connection is kept, and a send that finds none opens its own. */
export function createSmtp(options: SmtpOptions, connect: SmtpConnect, times: SmtpTimes = TIMES): MailSender {
  let idle: { connection: SmtpConnection; timer: ReturnType<typeof setTimeout> } | undefined

  const take = async (mail: OutgoingMail): Promise<SmtpConnection> => {
    const kept = idle
    idle = undefined
    if (kept) {
      clearTimeout(kept.timer)
      if (await kept.connection.reset()) return kept.connection
    }
    const connection = new SmtpConnection(await connectWithin(options, connect, times.connect), times.command)
    const host = mail.id.slice(mail.id.lastIndexOf("@") + 1)
    try {
      await connection.open(options, HOST_NAME.test(host) ? host : "[127.0.0.1]")
      return connection
    } catch (error) {
      connection.close()
      throw error
    }
  }

  return {
    async send(mail) {
      const connection = await take(mail)
      try {
        await connection.deliver(mail)
      } catch (error) {
        connection.close()
        throw error
      }
      if (!options.reuse || idle) return connection.quit()
      const timer = setTimeout(() => {
        idle = undefined
        void connection.quit()
      }, times.idle)
      timer.unref()
      connection.rest()
      idle = { connection, timer }
    },
  }
}
