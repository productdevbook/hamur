import { defineHandler, type HamurEvent, type StandardJSONSchemaV1, type StandardSchemaV1 } from "hamur/server"
import { commentsApi, contentApi, formsApi } from "./site-content.ts"

type Json = Record<string, unknown>

const STRING = { type: "string" }
const VERSION = { type: "integer", minimum: 0 }
const UNIT = { type: "number", minimum: 0, maximum: 1 }
const DATE = { type: "string", format: "date-time" }
const object = (properties: Json, required: string[] = Object.keys(properties)): Json => ({
  type: "object",
  properties,
  ...(required.length ? { required } : {}),
})
const listOf = (items: Json): Json => ({ type: "array", items })

const STATUS = { enum: ["draft", "scheduled", "published", "archived"] }
const REVIEW = { enum: ["requested", "changes"] }
const ENTRY = {
  ...object({ id: STRING, path: STRING, locale: STRING, body: { description: "The Markdown AST" } }, ["id"]),
  additionalProperties: true,
}
const DRAFT = object({ entry: ENTRY, status: STATUS, version: VERSION, publishedAt: STRING }, [
  "entry",
  "status",
  "version",
])
const WRITTEN = object({ version: VERSION })
const MOVED = object({ version: VERSION, status: STATUS })
const ERROR = object({ message: STRING })
const INVALID = object({
  message: STRING,
  issues: listOf(object({ message: STRING, path: listOf({ type: ["string", "integer"] }) })),
})

const content = (schema: Json) => ({ content: { "application/json": { schema } } })
const refusal = (description: string, schema: Json = ERROR) => ({ description, ...content(schema) })
const body = (schema: Json) => ({ required: true, ...content(schema) })

const COLLECTION = { collection: { ...STRING, description: "The name of the collection" } }
const IDS = { ...COLLECTION, id: { ...STRING, description: "The id of the entry, a `/` in it as `%2F`" } }
const DRAFTS = {
  const: "1",
  description:
    "`1` reads the latest rows as a member, each with its `status` and `version`, in place of the published entries.",
}

/** The path and query parameters as OpenAPI lists them; `contentApi` checks what is sent. */
const parameters = (properties: Json, required: string[] = []): StandardSchemaV1 & StandardJSONSchemaV1 => ({
  "~standard": {
    version: 1,
    vendor: "hamur-cms",
    validate: (value) => ({ value }),
    jsonSchema: { input: () => object(properties, required), output: () => object(properties, required) },
  },
})

const TOKEN = { accessToken: [] }
const MEMBER_REFUSALS = {
  401: refusal("No signed-in user, or an access token or a session that is not valid for this site"),
  403: refusal("Not a member of the site, or the policies refuse the action"),
}
const MISSING = refusal("No such collection or entry")
const CONFLICT = "The entry changed since it was read, or its state refuses the change"

const READ = {
  tags: ["cms"],
  security: [{}, TOKEN],
  responses: { 400: refusal("A bad query"), ...MEMBER_REFUSALS, 404: MISSING },
}
const READ_AS =
  "Without `drafts` the published entries, the same for every caller who may read the collection. With `drafts=1` the caller is the user of the access token or of the session, and the answer is never stored by a cache."
const CLOSED = "Answers no entries to a caller who may not read this collection."
const WRITE = {
  tags: ["cms"],
  security: [TOKEN],
  responses: {
    400: refusal("A bad body"),
    ...MEMBER_REFUSALS,
    404: MISSING,
    409: refusal(CONFLICT),
    413: refusal("The body is over the server's limit"),
    415: refusal("The body is not application/json"),
  },
}
const WRITE_AS = "The caller is the user of the access token, or of the session on a request from the site itself."

const answer = (_: unknown, { event }: { event: HamurEvent }) => contentApi(event)

export const cmsEntries = defineHandler({
  route: "/api/_cms/:collection",
  method: "GET",
  raw: true,
  input: parameters({
    ...COLLECTION,
    drafts: DRAFTS,
    order: {
      ...STRING,
      description: "Comma-separated `field`, `field:asc` or `field:desc`; the collection's order without it.",
    },
    limit: { type: "integer", minimum: 0, description: "At most 100, which is the default." },
    skip: { type: "integer", minimum: 0 },
  }),
  meta: {
    ...READ,
    summary: "List the entries of a collection",
    description: `${READ_AS} Filter with \`where[field]=value\` or \`where[field][operator]=value\`, as at \`/api/_content/<collection>\`. ${CLOSED}`,
    operationId: "listCmsEntries",
    responses: {
      200: {
        description: "The entries, or with `drafts=1` their latest rows",
        ...content({ oneOf: [listOf(ENTRY), listOf(DRAFT)] }),
      },
      ...READ.responses,
    },
  },
  handler: answer,
})

export const cmsEntryRead = defineHandler({
  route: "/api/_cms/:collection/:id",
  method: "GET",
  raw: true,
  input: parameters({ ...IDS, drafts: DRAFTS }),
  meta: {
    ...READ,
    summary: "Read an entry",
    description: `${READ_AS} ${CLOSED}`,
    operationId: "getCmsEntry",
    responses: {
      200: { description: "The entry, or with `drafts=1` its latest row", ...content({ oneOf: [ENTRY, DRAFT] }) },
      ...READ.responses,
      409: refusal("With `drafts=1`, the entry changed while it was read"),
    },
  },
  handler: answer,
})

const FIELDS = {
  path: { type: ["string", "null"] },
  data: { type: "object" },
  body: { description: "The Markdown AST" },
}

export const cmsEntryCreate = defineHandler({
  route: "/api/_cms/:collection",
  method: "POST",
  status: 201,
  raw: true,
  input: parameters(COLLECTION),
  meta: {
    ...WRITE,
    summary: "Create an entry",
    description: `A draft. ${WRITE_AS}`,
    operationId: "createCmsEntry",
    requestBody: body(object({ id: STRING, locale: STRING, translationOf: STRING, ...FIELDS }, ["data"])),
    responses: {
      201: { description: "Created", ...content(object({ id: STRING, version: VERSION })) },
      ...WRITE.responses,
      409: refusal("The id or the path is taken"),
      422: refusal(
        "`data` does not pass the collection's schema, or a document holds what the CMS does not store",
        INVALID,
      ),
    },
  },
  handler: answer,
})

export const cmsEntryUpdate = defineHandler({
  route: "/api/_cms/:collection/:id",
  method: "PATCH",
  raw: true,
  input: parameters(IDS),
  meta: {
    ...WRITE,
    summary: "Save an entry",
    description: WRITE_AS,
    operationId: "updateCmsEntry",
    requestBody: body(object({ version: VERSION, ...FIELDS }, ["version"])),
    responses: {
      200: { description: "Saved", ...content(WRITTEN) },
      ...WRITE.responses,
      422: refusal(
        "`data` does not pass the collection's schema, or a document holds what the CMS does not store",
        INVALID,
      ),
    },
  },
  handler: answer,
})

export const cmsEntryDelete = defineHandler({
  route: "/api/_cms/:collection/:id",
  method: "DELETE",
  raw: true,
  input: parameters({
    ...IDS,
    purge: { const: "1", description: "`1` deletes an entry that is in the trash for good." },
  }),
  meta: {
    ...WRITE,
    summary: "Move an entry to the trash, or delete it for good",
    description: WRITE_AS,
    operationId: "deleteCmsEntry",
    requestBody: body(WRITTEN),
    responses: {
      200: {
        description: "In the trash, or with `purge=1` deleted",
        ...content({ oneOf: [WRITTEN, object({ id: STRING })] }),
      },
      ...WRITE.responses,
    },
  },
  handler: answer,
})

export const cmsEntryPublish = defineHandler({
  route: "/api/_cms/:collection/:id/publish",
  method: "POST",
  raw: true,
  input: parameters(IDS),
  meta: {
    ...WRITE,
    summary: "Publish or schedule an entry",
    description: `A future \`at\` schedules it. ${WRITE_AS}`,
    operationId: "publishCmsEntry",
    requestBody: body(
      object({ version: VERSION, at: DATE, until: { ...DATE, type: ["string", "null"] } }, ["version"]),
    ),
    responses: { 200: { description: "Published or scheduled", ...content(MOVED) }, ...WRITE.responses },
  },
  handler: answer,
})

export const cmsEntryUnpublish = defineHandler({
  route: "/api/_cms/:collection/:id/unpublish",
  method: "POST",
  raw: true,
  input: parameters(IDS),
  meta: {
    ...WRITE,
    summary: "Return an entry to draft",
    description: WRITE_AS,
    operationId: "unpublishCmsEntry",
    requestBody: body(WRITTEN),
    responses: { 200: { description: "A draft again", ...content(MOVED) }, ...WRITE.responses },
  },
  handler: answer,
})

export const cmsEntrySchedule = defineHandler({
  route: "/api/_cms/:collection/:id/schedule",
  method: "POST",
  raw: true,
  input: parameters(IDS),
  meta: {
    ...WRITE,
    summary: "Move the dates of a scheduled or published entry",
    description: `\`at\` moves while the publish time is ahead; \`until\` is the end, \`null\` for none. One left out stays. ${WRITE_AS}`,
    operationId: "scheduleCmsEntry",
    requestBody: body(
      object({ version: VERSION, at: DATE, until: { ...DATE, type: ["string", "null"] } }, ["version"]),
    ),
    responses: { 200: { description: "Moved", ...content(MOVED) }, ...WRITE.responses },
  },
  handler: answer,
})

export const cmsEntryReview = defineHandler({
  route: "/api/_cms/:collection/:id/review",
  method: "POST",
  raw: true,
  input: parameters(IDS),
  meta: {
    ...WRITE,
    summary: "Ask for the review of a draft, or send it back",
    description: `\`changes\` sends a draft that waits back and needs a \`note\`; a publish approves it. ${WRITE_AS}`,
    operationId: "reviewCmsEntry",
    requestBody: body(
      object({ version: VERSION, review: REVIEW, note: { ...STRING, maxLength: 2000 } }, ["version", "review"]),
    ),
    responses: {
      200: { description: "Asked or sent back", ...content(object({ version: VERSION, review: REVIEW })) },
      ...WRITE.responses,
    },
  },
  handler: answer,
})

export const cmsEntryRestore = defineHandler({
  route: "/api/_cms/:collection/:id/restore",
  method: "POST",
  raw: true,
  input: parameters(IDS),
  meta: {
    ...WRITE,
    summary: "Take an entry out of the trash",
    description: `It has the status it had before. ${WRITE_AS}`,
    operationId: "restoreCmsEntry",
    requestBody: body(WRITTEN),
    responses: { 200: { description: "Out of the trash", ...content(MOVED) }, ...WRITE.responses },
  },
  handler: answer,
})

const FILE = object(
  {
    url: STRING,
    alt: STRING,
    width: { type: "integer" },
    height: { type: "integer" },
    type: STRING,
    position: { ...STRING, description: "The focal point as a CSS `object-position`" },
  },
  ["url", "alt", "type", "position"],
)
const NO_FILE = refusal("No such file or upload")
const OVER = refusal("The file is over the plan of the site, over 5 GB or over what was announced")
const TYPE = refusal("The media library does not take the type, or the body is not application/json")
const UPLOAD = {
  tags: ["cms"],
  security: [TOKEN],
  responses: { ...MEMBER_REFUSALS, 404: NO_FILE },
}

export const cmsMediaRead = defineHandler({
  route: "/api/_cms/media",
  method: "GET",
  raw: true,
  input: parameters({ id: { ...listOf(STRING), minItems: 1, maxItems: 100 } }),
  meta: {
    tags: ["cms"],
    summary: "Read files of the media library",
    description:
      "The same for every caller: an object with each id asked for, `null` for one that is no file a visitor may read.",
    operationId: "getCmsMedia",
    responses: {
      200: {
        description: "The files by id",
        ...content({ type: "object", additionalProperties: { oneOf: [FILE, { type: "null" }] } }),
      },
      400: refusal("A bad query"),
    },
  },
  handler: answer,
})

export const cmsMediaCreate = defineHandler({
  route: "/api/_cms/media",
  method: "POST",
  status: 201,
  raw: true,
  meta: {
    ...UPLOAD,
    summary: "Reserve an upload to the media library",
    description: `Send the bytes to \`uploadURL\` with a \`PUT\` of the same \`Content-Type\`, then complete the upload. ${WRITE_AS}`,
    operationId: "createCmsMedia",
    requestBody: body(
      object(
        {
          name: STRING,
          type: STRING,
          bytes: { type: "integer", minimum: 1 },
          folder: STRING,
          alt: STRING,
          focal: object({ x: UNIT, y: UNIT }, ["x", "y"]),
          replaces: STRING,
        },
        ["name", "type", "bytes"],
      ),
    ),
    responses: {
      201: { description: "Reserved", ...content(object({ id: STRING, uploadURL: STRING })) },
      ...UPLOAD.responses,
      400: refusal("A bad body"),
      409: refusal("The file to replace is in the trash"),
      413: OVER,
      415: TYPE,
    },
  },
  handler: answer,
})

export const cmsMediaComplete = defineHandler({
  route: "/api/_cms/media/:id/complete",
  method: "POST",
  raw: true,
  meta: {
    ...UPLOAD,
    summary: "Complete an upload",
    description: `The bytes sent are checked and the file is in the library. ${WRITE_AS}`,
    operationId: "completeCmsMedia",
    responses: {
      200: {
        description: "The file",
        ...content({
          ...object({
            id: STRING,
            name: STRING,
            type: STRING,
            bytes: { type: "integer" },
            version: VERSION,
            url: STRING,
          }),
          additionalProperties: true,
        }),
      },
      ...UPLOAD.responses,
      409: refusal("Nothing was sent to the upload URL yet, or the upload is for the place of another file"),
      413: OVER,
      415: TYPE,
    },
  },
  handler: answer,
})

export const cmsMediaCancel = defineHandler({
  route: "/api/_cms/media/:id/cancel",
  method: "POST",
  raw: true,
  meta: {
    ...UPLOAD,
    summary: "Cancel an upload",
    description: `For the user who reserved it. ${WRITE_AS}`,
    operationId: "cancelCmsMedia",
    responses: {
      200: { description: "Cancelled", ...content(object({ id: STRING })) },
      ...UPLOAD.responses,
      415: refusal("A session's request that is not application/json"),
    },
  },
  handler: answer,
})

export const cmsForm = defineHandler({
  route: "/api/_cms/forms/:form",
  method: "POST",
  status: 201,
  raw: true,
  meta: {
    tags: ["cms"],
    summary: "Send a message with a form",
    description:
      "Stores what a visitor sends with a form of the site: an object of its fields, or the fields of an HTML form. A browser that posts the form itself, whose `Accept` has `text/html`, is answered with a page. At most 64 KB, and five a minute and fifty a day from one sender.",
    operationId: "sendCmsForm",
    requestBody: {
      required: true,
      content: {
        "application/json": { schema: { type: "object", additionalProperties: true } },
        "multipart/form-data": { schema: { type: "object", additionalProperties: true } },
      },
    },
    responses: {
      201: { description: "Stored", ...content(object({ form: STRING })) },
      303: { description: "Stored; the page that says so, for a browser" },
      400: refusal("A bad body"),
      403: refusal("A request of another site"),
      404: refusal("The site has no such form"),
      413: refusal("The body is over 64 KB"),
      415: refusal("The body is not application/json or the fields of a form"),
      422: { description: "The message does not pass the form", ...content(INVALID) },
      429: refusal("More than five a minute or fifty a day"),
      503: refusal("The site is suspended, or the form takes no messages at the moment"),
    },
  },
  handler: (_, { event }) => formsApi(event),
})

/** The page a browser without a script is led to once its message is stored; without `sent`, the entry of a collection named `forms`. */
export const cmsFormThanks = defineHandler({
  route: "/api/_cms/forms/:form",
  method: "GET",
  raw: true,
  meta: { hidden: true },
  handler: (_, { event }) => formsApi(event),
})

const COMMENT = object({ name: STRING, text: STRING }, ["text"])

export const cmsComment = defineHandler({
  route: "/api/_cms/comments/:collection",
  method: "POST",
  status: 201,
  raw: true,
  input: parameters(
    {
      ...COLLECTION,
      entry: { ...STRING, description: "The id of the entry" },
      parent: { ...STRING, description: "The id of the comment it answers" },
    },
    ["entry"],
  ),
  meta: {
    tags: ["cms"],
    summary: "Send a comment on an entry",
    description:
      "Stores a comment on an entry of a collection that takes comments, a reply with `parent`. Its author is the user of the session; a guest sends a `name`. It is shown once it is approved. A browser that posts the form itself, whose `Accept` has `text/html`, is answered with a page. At most 64 KB, and five a minute and fifty a day from one sender.",
    operationId: "sendCmsComment",
    requestBody: {
      required: true,
      content: {
        "application/json": { schema: COMMENT },
        "multipart/form-data": { schema: COMMENT },
      },
    },
    responses: {
      201: { description: "Stored", ...content(object({ status: { enum: ["pending", "approved"] } })) },
      303: { description: "Stored; the page that says so, for a browser" },
      400: refusal("A bad body"),
      401: refusal("The site takes comments from accounts alone, and no one is signed in"),
      403: refusal("A request of another site, or an entry that is closed for comments"),
      404: refusal("The site has no such entry that takes comments, or the comment it answers is not shown"),
      413: refusal("The body is over 64 KB"),
      415: refusal("The body is not application/json or the fields of a form"),
      422: { description: "The comment does not pass", ...content(INVALID) },
      429: refusal("More than five a minute or fifty a day"),
      503: refusal("The site is suspended, or takes no comments at the moment"),
    },
  },
  handler: (_, { event }) => commentsApi(event),
})

/** The page a browser without a script is led to once its comment is stored; without `sent`, the entry of a collection named `comments`. */
export const cmsCommentThanks = defineHandler({
  route: "/api/_cms/comments/:collection",
  method: "GET",
  raw: true,
  meta: { hidden: true },
  handler: (_, { event }) => commentsApi(event),
})

/** Any other path below `/api/_cms/`: 404. */
export const cmsEntryOther = defineHandler({
  route: "/api/_cms/**:path",
  method: "GET",
  raw: true,
  meta: { hidden: true },
  handler: answer,
})
