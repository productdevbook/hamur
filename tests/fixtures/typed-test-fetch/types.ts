import { $fetch } from "hamur/test"

export async function typed(): Promise<void> {
  const greeting = await $fetch("/api/greet")
  const hello: string = greeting.hello
  const count: number = greeting.count
  // @ts-expect-error the route returns hello and count, not greeting
  void greeting.greeting
  // @ts-expect-error hello is a string
  const wrong: number = greeting.hello
  void [hello, count, wrong]
}
