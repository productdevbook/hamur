export interface SmtpServerOptions {
  /** TLS from the first byte. */
  tls?: { key: string; cert: string }
  /** Offered as STARTTLS; AUTH and MAIL are refused before it. */
  starttls?: { key: string; cert: string }
  /** The one AUTH mechanism offered; `ada` / `s3cret` signs in. */
  auth?: "PLAIN" | "LOGIN"
  /** More EHLO keywords. */
  extensions?: string[]
  /** The answer to the next command of a verb, once; `close` ends the connection instead, for `.` in place of confirming a message. */
  answers?: Partial<Record<string, string>>
  /** Sent in the same write as the answer to STARTTLS, so before the handshake. */
  injected?: string
  /** Never greets. */
  silent?: boolean
  /** Accepts STARTTLS (offer it in `extensions`) and never answers the handshake. */
  stalled?: boolean
  /** Keeps its side open when the client ends its own, so only a torn down connection closes. */
  halfOpen?: boolean
}

export interface SmtpServer {
  port: number
  /** The command lines of each session in order; a STARTTLS session goes on as a new one. */
  sessions: string[][]
  /** Each message as the client meant it, dot-stuffing undone. */
  messages: string[]
  /** How many connections are open. */
  connections(): number
  /** Writes to every open connection, unasked. */
  write(text: string): void
  /** Ends every open connection. */
  drop(): void
  stop(): void
}

interface Peer {
  feed(chunk: Uint8Array): void
  close(): void
}

type Socket = Bun.Socket<Peer>

const btoaUtf8 = (text: string) => Buffer.from(text).toString("base64")
const USER = "ada"
const PASSWORD = "s3cret"

/** An SMTP server for tests, on `Bun.listen`. */
export function startSmtpServer(options: SmtpServerOptions = {}): SmtpServer {
  const sessions: string[][] = []
  const messages: string[] = []
  const open = new Set<Socket>()
  const answers = { ...options.answers }
  let secured: Bun.TCPSocketListener<Peer> | undefined

  function session(socket: Socket, secure: boolean): Peer {
    const commands: string[] = []
    sessions.push(commands)
    let text = ""
    let greeted = false
    let data = false
    let login: "user" | "password" | undefined
    let tunnel: Peer | undefined
    const say = (line: string) => void socket.write(`${line}\r\n`)

    function command(line: string): void {
      commands.push(line)
      if (login === "user") {
        login = line === btoaUtf8(USER) ? "password" : undefined
        return say(login ? "334 UGFzc3dvcmQ6" : `535 5.7.8 Bad credentials ${line}`)
      }
      if (login === "password") {
        login = undefined
        return say(line === btoaUtf8(PASSWORD) ? "235 2.7.0 Accepted" : `535 5.7.8 Bad credentials ${line}`)
      }
      const verb = line.split(" ", 1)[0]!.toUpperCase()
      const answer = answers[verb]
      if (answer !== undefined) {
        delete answers[verb]
        if (answer === "close") return void socket.end()
        return say(answer)
      }
      if (verb === "EHLO") {
        greeted = true
        const keywords = [
          ...(options.starttls && !secure ? ["STARTTLS"] : []),
          ...(options.auth && (secure || !options.starttls) ? [`AUTH ${options.auth}`] : []),
          ...(options.extensions ?? []),
        ]
        const lines = ["smtp.test", ...keywords]
        return say(lines.map((item, at) => `250${at === lines.length - 1 ? " " : "-"}${item}`).join("\r\n"))
      }
      if (verb === "QUIT") return void socket.end("221 Bye\r\n")
      if (!greeted) return say("503 5.5.1 EHLO first")
      if (verb === "STARTTLS" && options.stalled) {
        tunnel = { feed() {}, close() {} }
        return say("220 Ready")
      }
      if (verb === "STARTTLS" && secured) {
        say(`220 Ready${options.injected ? `\r\n${options.injected}` : ""}`)
        tunnel = pipe(socket, secured.port)
        return
      }
      if (options.starttls && !secure) return say("530 5.7.0 Must issue a STARTTLS command first")
      if (verb === "AUTH") {
        if (line === "AUTH LOGIN") {
          login = "user"
          return say("334 VXNlcm5hbWU6")
        }
        const good = line === `AUTH PLAIN ${btoaUtf8(`\0${USER}\0${PASSWORD}`)}`
        return say(good ? "235 2.7.0 Accepted" : `535 5.7.8 Bad credentials ${line}`)
      }
      if (verb === "DATA") {
        data = true
        return say("354 Go ahead")
      }
      say("250 2.0.0 Ok")
    }

    return {
      feed(chunk) {
        if (tunnel) return tunnel.feed(chunk)
        text += Buffer.from(chunk).toString("utf8")
        while (!tunnel) {
          const mark = data ? "\r\n.\r\n" : "\r\n"
          const end = text.indexOf(mark)
          if (end < 0) return
          const part = text.slice(0, end)
          text = text.slice(end + mark.length)
          if (data) {
            data = false
            if (answers["."] === "close") {
              delete answers["."]
              return void socket.end()
            }
            messages.push(`${part}\r\n`.replace(/(^|\n)\./g, "$1"))
            say("250 2.0.0 Queued")
          } else command(part)
        }
      },
      close: () => tunnel?.close(),
    }
  }

  function listen(tls: SmtpServerOptions["tls"], greets: boolean) {
    return Bun.listen<Peer>({
      hostname: "127.0.0.1",
      port: 0,
      allowHalfOpen: options.halfOpen ?? false,
      ...(tls ? { tls } : {}),
      socket: {
        open(socket) {
          open.add(socket)
          socket.data = session(socket, tls !== undefined)
          if (greets && !options.silent) socket.write("220 smtp.test ESMTP\r\n")
        },
        data: (socket, chunk) => socket.data.feed(chunk),
        close(socket) {
          open.delete(socket)
          socket.data?.close()
        },
        error() {},
      },
    })
  }

  if (options.starttls) secured = listen(options.starttls, false)
  const server = listen(options.tls, true)
  return {
    port: server.port,
    sessions,
    messages,
    connections: () => open.size,
    write(text) {
      for (const socket of open) socket.write(text)
    },
    drop() {
      for (const socket of open) socket.end()
    },
    stop() {
      server.stop(true)
      secured?.stop(true)
    },
  }
}

/** Carries the client's TLS records to the TLS listener and back. */
function pipe(client: Socket, port: number): Peer {
  const waiting: Uint8Array[] = []
  let inner: Bun.Socket<undefined> | undefined
  void Bun.connect<undefined>({
    hostname: "127.0.0.1",
    port,
    socket: {
      open(socket) {
        inner = socket
        for (const chunk of waiting.splice(0)) socket.write(new Uint8Array(chunk))
      },
      data: (_, chunk) => void client.write(new Uint8Array(chunk)),
      close: () => void client.end(),
      error() {},
    },
  })
  return {
    feed: (chunk) => void (inner ? inner.write(new Uint8Array(chunk)) : waiting.push(new Uint8Array(chunk))),
    close: () => void inner?.end(),
  }
}
