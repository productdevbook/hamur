import type { StandardSchemaV1 } from "../server/standard-schema.ts"
import { decodeEntries } from "./form.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3018 } from "../shared/diagnostics/client/HAMUR_E3018.ts"

export interface FormDataOptions {
  /** Bytes; above it the body fails with 413. Defaults to `server.maxBodySize` (1 MiB). */
  maxBodySize?: number
  /** Bytes of one file part; above it the body fails with 413. Defaults to `maxBodySize`. */
  maxFileSize?: number
  /** File parts; one more fails with 413. Defaults to 10. */
  maxFiles?: number
  /** Gets each file part as a stream; the returned `File` or string becomes the field's value, nothing drops the field. */
  onFile?(file: FileUpload): File | string | void | Promise<File | string | void>
}

/** A file part of a `multipart/form-data` body, streamed from the request as it is read. */
export interface FileUpload {
  /** The form field's name. */
  field: string
  /** The file's name as sent, without any directory part. */
  name: string
  type: string
  stream: ReadableStream<Uint8Array>
}

/** The data of the failure a handler form answers when its input does not validate. */
export interface ValidationFailure {
  issues: Array<{ path: Array<string | number>; message: string }>
  values: Record<string, unknown>
}

export function issuePath(path: StandardSchemaV1.Issue["path"]): Array<string | number> {
  return (path ?? []).map((segment) => {
    const key = typeof segment === "object" && segment !== null ? segment.key : segment
    return typeof key === "symbol" ? (key.description ?? "") : key
  })
}

/** The `values` a failure echoes: no `_`-prefixed field, no file. */
export const formValues = (form: FormData) =>
  decodeEntries(form, (name, value) => typeof value === "string" && !name.startsWith("_"))

const FAILURE = Symbol.for("hamur.actionFailure")

export interface ActionFailure<D = unknown> {
  readonly status: number
  readonly data: D
  readonly [FAILURE]: true
}

export function fail<D = undefined>(status: number, data?: D): ActionFailure<D> {
  if (!Number.isInteger(status) || status < 400 || status > 499) throw new DiagnosticError(HAMUR_E3018, { status })
  return { status, data: data as D, [FAILURE]: true }
}

export function isActionFailure(value: unknown): value is ActionFailure {
  return typeof value === "object" && value !== null && (value as { [FAILURE]?: boolean })[FAILURE] === true
}
