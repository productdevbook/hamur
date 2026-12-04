export interface ReportContext {
  requestId?: string
  traceId?: string
  phase?: string
  route?: string
  url?: string
  source?: string
}

export function captureException(error: unknown, context: ReportContext): void {
  const body = JSON.stringify({ message: error instanceof Error ? error.message : String(error), context })
  void fetch("https://reporter.example/api/events", { method: "POST", body, keepalive: true }).catch(() => {})
}
