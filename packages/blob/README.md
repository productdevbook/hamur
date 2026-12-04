# @hamur/blob

The first-party blob module for [Hamur](https://github.com/productdevbook/hamur), a full-stack web framework for Bun. Files of any size with their type and metadata, `useBlob()` with `put`, `get`, `head`, `list`, `delete`, `serve` and `presign`, on the disk, on S3 (or any S3 API: R2, MinIO) or on R2 through its binding, on every preset. It has no dependency.

## Install

```sh
bun add @hamur/blob
```

Add it to `modules` in `hamur.config.ts`. Without a `blob` key the store is `.data/blob` on bun and node and the `BLOB` R2 binding on Cloudflare; vercel and netlify need `s3`:

```ts
import { defineConfig, env } from "hamur"
import blob from "@hamur/blob"

export default defineConfig({
  modules: [blob],
  blob: { driver: "s3", bucket: "uploads", secretAccessKey: env("S3_SECRET"), dev: { driver: "fs" } },
})
```

`S3_SECRET` is declared in `app/env.ts` and read when the server starts.

## Example

```ts
import { defineHandler } from "hamur/server"
import { ensureBlob, useBlob } from "@hamur/blob/server"

export const upload = defineHandler({
  method: "PUT",
  route: "/avatars/:name",
  raw: true,
  async handler({ name }, { event }) {
    const file = await event.request.blob()
    ensureBlob(file, { maxSize: "2MB", types: ["image"] })
    return useBlob().put(`avatars/${name}`, file, { addRandomSuffix: true })
  },
})

export const avatar = defineHandler({
  method: "GET",
  route: "/avatars/**:pathname",
  raw: true,
  handler: ({ pathname }, { event }) => useBlob().serve(event, `avatars/${pathname.join("/")}`),
})
```

## Docs

[Documentation](https://docs.productdevbook.com/) and the [API reference](https://docs.productdevbook.com/api-reference/blob). MIT license.
