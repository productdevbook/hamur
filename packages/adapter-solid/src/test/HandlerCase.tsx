import type { JSX } from "@solidjs/web"
import type { Handler } from "hamur/adapter"
import { createUseAsyncData, useAsyncData, useAsyncDataEntry, useLazyAsyncData } from "../index.ts"

const useShort = createUseAsyncData({ default: () => ({ title: "wait" }) })

export default function HandlerCase(props: {
  fn: Handler<any, any>
  input?: unknown
  options?: object
  form?: "plain" | "lazy" | "factory"
  children?: JSX.Element
}) {
  const use = props.form === "lazy" ? useLazyAsyncData : props.form === "factory" ? useShort : useAsyncData
  const result = (use as (...args: unknown[]) => ReturnType<typeof useAsyncData>)(props.fn, props.input, props.options)
  const entry = useAsyncDataEntry(props.fn, (typeof props.input === "function" ? props.input() : props.input) as never)
  return (
    <>
      <p>
        {JSON.stringify(result.data())} {result.status()} {JSON.stringify(entry.data())}
      </p>
      {props.children}
    </>
  )
}
