/// <reference path="../env.d.ts" />
import { queue, testBuild } from "#hamur/mail/config"
import { enqueue, useLogger, type TaskName } from "hamur/server"
import type { MailMessage, MailResult, MailTemplateName } from "../types.ts"
import { messageDeps } from "./message.ts"
import { packMail, sendQueued } from "./queue.ts"
import { transmitDeps } from "./runtime.ts"
import { createSendMail } from "./send.ts"

/** A string, since `TaskName` holds the task only in an app with `@hamur/mail`. */
const TASK: string = "mail:send"

const send = createSendMail({
  ...messageDeps(),
  queue,
  enqueue: (mail, delay) =>
    testBuild
      ? sendQueued(transmitDeps, mail, useLogger())
      : enqueue(TASK as TaskName, packMail(mail) as never, delay === undefined ? {} : { delay }),
})

/** Checks the message, runs `mail:beforeSend`, writes the MIME message and hands it to `mail.transport` or the queue. */
export function sendMail<T extends MailTemplateName>(
  message: MailMessage<T>,
  options?: { queue?: boolean; delay?: number },
): Promise<MailResult> {
  return send(message as MailMessage, options)
}
