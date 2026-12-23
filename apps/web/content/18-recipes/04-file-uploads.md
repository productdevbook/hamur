# File uploads

Goal: accept an image from a form, refuse what is too large or not an image, keep it, and serve it back. This replaces `readMultipartFormData` and NuxtHub's blob upload.

1. Add `@hamur/blob` to the app and to `use`. With no `blob` key it stores on the disk under `.data/blob` on `bun`, `node`, `static` and under `hamur dev`, and in R2 on `cloudflare`. For S3, R2 over S3 or any host without a disk, set the driver:

Declare `S3_KEY` and `S3_SECRET` in [`app/env.ts` as shown in Blob](/blob) before using this config.

@include samples/recipes/file-uploads-config.ts

2. Save the handlers in `server/file-uploads.ts`. An HTTP route expects JSON by default. Use `raw: true` and `readMultipart` for the browser’s `multipart/form-data` body. A request over the limits gets a 413. `ensureBlob` checks the size and the type the client sent and throws a 400 with a message the user may see. That type is not proof of what is in the file; the files are served with a sandboxing `content-security-policy` and `nosniff`, so a hostile one cannot run script. `serve` streams the stored file, with ranges and ETags:

@include samples/recipes/file-uploads.ts

3. Add `export { uploadImage, image } from "./file-uploads.ts"` to `server/index.ts`. Send the file from the browser with `fetch`. For a handler without a route, the [generated stub](/handlers) can send the file for you.

@include samples/recipes/file-uploads-client.ts

Both handlers are open to everyone as written. Check the user before `put` and before `serve`, as in [Auth with sessions](/recipes/auth-with-sessions). The body limit of the host also applies to `readMultipart`: 4.5 MB on Vercel, 6 MB on Netlify. For bigger files use `useMultipartUpload`, which sends parts of 5 MiB or more.

See also: [Blob](/blob#uploads), [`@hamur/blob` reference](/api-reference/blob), [Handlers](/handlers).
