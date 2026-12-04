import { callHandler, mockEvent } from "hamur/test"
import { clearSentMail, sentMail } from "@hamur/mail/test"
import { expect, test } from "bun:test"
import { signUp } from "../server/index.ts"

test("a sign-up sends one welcome mail to the address", async () => {
  await clearSentMail()
  const response = await callHandler(signUp, mockEvent("/sign-up", { body: { name: "Ada", email: "Ada@Example.com" } }))
  expect(response.status).toBe(200)
  const mails = await sentMail()
  expect(mails).toHaveLength(1)
  expect(mails[0]).toMatchObject({ to: ["ada@example.com"], subject: "Welcome to Acme", template: "Welcome" })
  expect(mails[0]!.html).toContain("Welcome, Ada")
  expect(mails[0]!.html).toContain('href="https://acme.example/dashboard"')
})

test("an address that is not one is refused and nothing is sent", async () => {
  await clearSentMail()
  const response = await callHandler(signUp, mockEvent("/sign-up", { body: { name: "Ada", email: "ada@" } }))
  expect(response.status).toBe(400)
  expect(await sentMail()).toEqual([])
})
