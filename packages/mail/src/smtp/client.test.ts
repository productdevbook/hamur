import { afterEach, expect, test } from "bun:test"
import { outgoing } from "../../test/outgoing.ts"
import { startSmtpServer, type SmtpServer, type SmtpServerOptions } from "../../test/smtp-server.ts"
import { createSmtp, dataOf, UNCONFIRMED, type SmtpOptions, type SmtpTimes } from "./client.ts"
import { bunConnect } from "./sockets.ts"

const servers: SmtpServer[] = []

afterEach(() => {
  for (const server of servers.splice(0)) server.stop()
})

function setup(
  server: SmtpServerOptions = {},
  options: Partial<SmtpOptions> = {},
  times: Partial<SmtpTimes> = {},
): { server: SmtpServer; send: ReturnType<typeof createSmtp>["send"] } {
  const started = startSmtpServer(server)
  servers.push(started)
  const sender = createSmtp(
    { host: "127.0.0.1", port: started.port, secure: false, reuse: true, ...options },
    bunConnect,
    { connect: 5000, command: 5000, idle: 5000, ...times },
  )
  return { server: started, send: sender.send }
}

const failure = (promise: Promise<unknown>): Promise<string> =>
  promise.then(
    () => "sent",
    (error: Error) => error.message,
  )

const until = async (done: () => boolean) => {
  for (let tries = 0; !done() && tries < 200; tries++) await Bun.sleep(10)
  expect(done()).toBe(true)
}

test("the message goes out dot-stuffed, every line end a CRLF", () => {
  expect(dataOf(".a\r\n..b\n.\rc")).toBe("..a\r\n...b\r\n..\r\nc\r\n.\r\n")
})

test("one transaction: EHLO with the Message-ID's host, MAIL, RCPT, DATA, and the message as it was", async () => {
  const { server, send } = setup({}, { reuse: false })
  const big = `${"x".repeat(70)}\r\n`.repeat(20_000)
  await send(outgoing(`.one\r\n.\r\n..two\r\n${big}`))
  expect(server.messages).toEqual([`Subject: s\r\n\r\n.one\r\n.\r\n..two\r\n${big}\r\n`])
  await until(() => server.sessions[0]!.length === 5)
  expect(server.sessions).toEqual([
    ["EHLO acme.dev", "MAIL FROM:<hello@acme.dev>", "RCPT TO:<ada@x.dev>", "DATA", "QUIT"],
  ])
})

test("a server without STARTTLS gets no AUTH and no mail", async () => {
  const { server, send } = setup(
    { auth: "PLAIN" },
    { secure: "starttls", credentials: () => ({ user: "ada", password: "s3cret" }) },
  )
  expect(await failure(send(outgoing("hi")))).toBe(
    `127.0.0.1:${server.port} did not offer STARTTLS; refusing to send credentials in clear text`,
  )
  expect(server.sessions).toEqual([["EHLO acme.dev"]])
})

test("an address outside ASCII needs SMTPUTF8", async () => {
  const without = setup()
  expect(await failure(without.send(outgoing("hi", "zoë@x.dev")))).toBe(
    'the server does not offer SMTPUTF8, needed for "zoë@x.dev"',
  )
  const { server, send } = setup({ extensions: ["SMTPUTF8"] })
  await send(outgoing("hi", "zoë@x.dev"))
  expect(server.sessions[0]).toContain("MAIL FROM:<hello@acme.dev> SMTPUTF8")
  expect(server.sessions[0]).toContain("RCPT TO:<zoë@x.dev>")
})

test("a refusal fails with the server's text, without the addresses and credentials it repeats", async () => {
  const refused = setup({ answers: { RCPT: "550-5.1.1 <ADA@x.dev>:\r\n550 5.1.1 Recipient address rejected" } })
  expect(await failure(refused.send(outgoing("hi")))).toBe("550 5.1.1 <…>: 5.1.1 Recipient address rejected")
  expect(refused.server.messages).toEqual([])
  const auth = setup({ auth: "PLAIN" }, { credentials: () => ({ user: "ada", password: "wr0ng" }) })
  expect(await failure(auth.send(outgoing("hi")))).toBe("535 5.7.8 Bad credentials AUTH PLAIN …")
  const login = setup({ auth: "LOGIN" }, { credentials: () => ({ user: "ada", password: "wr0ng" }) })
  expect(await failure(login.send(outgoing("hi")))).toBe("535 5.7.8 Bad credentials …")
})

test("a line break in an envelope address or a host name never reaches the server", async () => {
  const { server, send } = setup()
  expect(await failure(send(outgoing("hi", "ada@x.dev>\r\nRCPT TO:<eve@x.dev")))).toBe(
    "the RCPT command holds a line break",
  )
  expect(server.sessions[0]!.some((line) => line.includes("eve"))).toBe(false)
  await send({ ...outgoing("hi"), id: "1@acme.dev\r\nRSET" })
  expect(server.sessions[1]![0]).toBe("EHLO [127.0.0.1]")
})

test("an idle connection is reused, and one that the server ended or that failed is not", async () => {
  const { server, send } = setup()
  await send(outgoing("1"))
  await send(outgoing("2"))
  expect(server.sessions).toHaveLength(1)
  expect(server.sessions[0]!.filter((line) => line === "RSET")).toHaveLength(1)
  server.drop()
  await send(outgoing("3"))
  expect(server.sessions).toHaveLength(2)
  expect(await failure(send(outgoing("4", "a\nb")))).toBe("the RCPT command holds a line break")
  await send(outgoing("5"))
  expect(server.sessions).toHaveLength(3)
  expect(server.messages).toHaveLength(4)
})

test("messages sent at once each have their own connection, and one of them is kept", async () => {
  const { server, send } = setup()
  await Promise.all([send(outgoing("1")), send(outgoing("2")), send(outgoing("3"))])
  expect(server.sessions).toHaveLength(3)
  await until(() => server.sessions.filter((session) => session.includes("QUIT")).length === 2)
  for (const session of server.sessions) expect(session.filter((line) => line === "DATA")).toHaveLength(1)
  await send(outgoing("4"))
  expect(server.sessions).toHaveLength(3)
})

test("an idle connection is closed after its time", async () => {
  const { server, send } = setup({}, {}, { idle: 50 })
  await send(outgoing("1"))
  await until(() => server.sessions[0]!.includes("QUIT"))
  await send(outgoing("2"))
  expect(server.sessions).toHaveLength(2)
})

test("a server that says nothing, or closes, fails the send", async () => {
  const silent = setup({ silent: true }, {}, { command: 50 })
  expect(await failure(silent.send(outgoing("hi")))).toBe("the server did not answer the greeting within 0.05 s")
  const closing = setup({ answers: { MAIL: "close" } })
  expect(await failure(closing.send(outgoing("hi")))).toBe("the server closed the connection")
})

test("a connection that does not open in time fails the send", async () => {
  const sender = createSmtp(
    { host: "smtp.test", port: 587, secure: "starttls", reuse: false },
    () => new Promise(() => {}),
    { connect: 20, command: 20, idle: 20 },
  )
  expect(await failure(sender.send(outgoing("hi")))).toBe("smtp.test:587 did not accept a connection within 0.02 s")
})

test("a timed out connection is torn down, though the server keeps its side open", async () => {
  const silent = setup({ silent: true, halfOpen: true }, {}, { command: 50 })
  expect(await failure(silent.send(outgoing("hi")))).toContain("did not answer the greeting")
  await until(() => silent.server.connections() === 0)
  const stalled = setup(
    { extensions: ["STARTTLS"], stalled: true, halfOpen: true },
    { secure: "starttls" },
    { command: 500 },
  )
  expect(await failure(stalled.send(outgoing("hi")))).toContain("did not answer the TLS handshake")
  await until(() => stalled.server.connections() === 0)
})

test("a connection lost after the end of the message is not a refusal", async () => {
  const { send } = setup({ answers: { ".": "close" } })
  expect(await failure(send(outgoing("hi")))).toBe(UNCONFIRMED)
  const refused = setup({ answers: { DATA: "554 5.7.1 No" } })
  expect(await failure(refused.send(outgoing("hi")))).toBe("554 5.7.1 No")
})

test("a kept connection that received something while idle is not reused", async () => {
  const { server, send } = setup()
  await send(outgoing("1"))
  server.write("250 stale\r\n")
  await Bun.sleep(100)
  await send(outgoing("2"))
  expect(server.sessions).toHaveLength(2)
  expect(server.sessions.flat()).not.toContain("RSET")
})

test("a server that floods an idle connection is cut off", async () => {
  const { server, send } = setup()
  await send(outgoing("1"))
  await until(() => {
    server.write("x".repeat(32_768))
    return server.connections() === 0
  })
  await send(outgoing("2"))
  expect(server.messages).toHaveLength(2)
})
