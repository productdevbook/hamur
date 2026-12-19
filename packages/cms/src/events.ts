import { defineAppEvents, type StandardSchemaV1 } from "hamur/server"

/** The payload of `cms.published` and `cms.unpublished`: the entry and the version the write moved it to. */
export interface CmsEntryEvent {
  tenant: string
  collection: string
  id: string
  version: number
  /** Where visitors read the entry, or last read it when it is no longer public; `null` for an entry without a page. */
  path: string | null
  /** The other addresses they read it at before, oldest first, which no longer show it. */
  previousPaths: string[]
}

/** The payload of `cms.usage`: a tenant's metric that crossed 80 % or 100 % of its plan's limit. */
export interface CmsUsageEvent {
  tenant: string
  metric: string
  value: number
  limit: number
}

type Field = "string" | "number" | "path" | "paths"

const FIELD_TYPES: Record<Field, string> = {
  string: "a string",
  number: "a number",
  path: "a string or null",
  paths: "an array of strings",
}

const FITS: Record<Field, (value: unknown) => boolean> = {
  string: (value) => typeof value === "string",
  number: (value) => typeof value === "number" && Number.isFinite(value),
  path: (value) => typeof value === "string" || value === null,
  paths: (value) => Array.isArray(value) && value.every((one) => typeof one === "string"),
}

function object<T>(shape: { [K in keyof T]-?: Field }): StandardSchemaV1<T, T> {
  return {
    "~standard": {
      version: 1,
      vendor: "@hamur/cms",
      validate(value) {
        if (typeof value !== "object" || value === null) return { issues: [{ message: "must be an object" }] }
        const fields = value as Record<string, unknown>
        const issues = Object.entries<Field>(shape).flatMap(([key, kind]) =>
          FITS[kind](fields[key]) ? [] : [{ message: `${key} must be ${FIELD_TYPES[kind]}`, path: [key] }],
        )
        return issues.length ? { issues } : { value: value as T }
      },
    },
  }
}

const entry = object<CmsEntryEvent>({
  tenant: "string",
  collection: "string",
  id: "string",
  version: "number",
  path: "path",
  previousPaths: "paths",
})

export default defineAppEvents({
  "cms.published": entry,
  "cms.unpublished": entry,
  "cms.usage": object<CmsUsageEvent>({ tenant: "string", metric: "string", value: "number", limit: "number" }),
})
