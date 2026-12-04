import { $fetch } from "hamur/app"

export async function ask(question: string, onToken: (token: string) => void, signal: AbortSignal): Promise<void> {
  for await (const message of $fetch.stream(`/api/answer?q=${encodeURIComponent(question)}`, { signal })) {
    if (message.event === "token") onToken(message.text)
  }
}
