import { expect, test } from "bun:test"
import { defineConfig, type HamurConfig, type HeadInput } from "hamur"
import { configSource } from "./use.ts"
import { configValue } from "./tree.ts"
import type { HeadInput as AppHeadInput } from "hamur/app"

test("hamur and hamur/app share one HeadInput, and app.head takes its keys and a string titleTemplate", async () => {
  const same: HeadInput = {} as AppHeadInput
  const back: AppHeadInput = same
  const config = defineConfig(() => ({
    app: { head: { titleTemplate: "%s | Site", meta: [{ name: "a", content: "b", key: "a" }] } },
  }))
  // @ts-expect-error a function titleTemplate cannot be serialized to the client
  defineConfig(() => ({ app: { head: { titleTemplate: (title: string) => title } } }))
  // @ts-expect-error a meta tag's attributes are strings
  defineConfig(() => ({ app: { head: { meta: [{ name: 1 }] } } }))
  expect(back).toBe(same)
  const value: HamurConfig = await configValue(configSource(config)!, {
    mode: "production",
    command: undefined,
    dev: false,
    test: true,
  })
  expect(value.app?.head?.meta?.[0]?.key).toBe("a")
})
