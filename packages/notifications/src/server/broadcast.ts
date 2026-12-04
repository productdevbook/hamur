import { publishTopic } from "hamur/server/internal"
import type { Recipient } from "../types.ts"
import { notificationTopic } from "./topic.ts"

/** What publishes to the topic of `to`. */
export function openTopic(to: Recipient): (message: { notification: string; data: unknown }) => Promise<void> {
  const topic = notificationTopic(to)
  return (message) => publishTopic(topic, message)
}
