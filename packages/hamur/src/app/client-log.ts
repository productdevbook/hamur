export type ClientLogLevel = "warn" | "error"

let reporter: ((value: unknown) => void) | undefined

/** `#hamur/client-reports` sets it when `server.clientReports` is on; without it `logClient` is a `console` call. */
export function setLogReporter(fn: ((value: unknown) => void) | undefined): void {
  reporter = fn
}

/** Every `console` call of the client files; an `error` value also goes to the report queue. */
export function logClient(level: ClientLogLevel, value: unknown): void {
  console[level](value)
  if (level === "error") reporter?.(value)
}
