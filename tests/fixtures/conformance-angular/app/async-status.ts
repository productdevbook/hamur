/** The status names the other fixtures print: Angular's `resolved` is `success`, `loading` and `reloading` are `pending`. */
export const statusText = (status: string): string =>
  status === "resolved" ? "success" : status === "loading" || status === "reloading" ? "pending" : status
