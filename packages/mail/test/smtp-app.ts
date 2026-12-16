import { join } from "node:path"
import { dkimKeys } from "./dkim.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../hamur/src/config/use.ts"))

const dkim = await dkimKeys()

/** An app that sends one mail at `POST /send` through smtp on `localhost:<port>` with STARTTLS, signed in and DKIM-signed from its env. */
export const SMTP_APP = {
  "app/pages/index.ts": `export default () => "home";`,
  "app/env.ts": `import { defineEnv } from "hamur";\nexport default defineEnv({ SMTP_USER: {}, SMTP_PASSWORD: {}, DKIM_PRIVATE_KEY: {} });\n`,
  "server/index.ts": `export { send } from "./send.ts";\n`,
  "server/send.ts": `import { defineHandler } from "hamur/server";
import { sendMail } from "@hamur/mail/server";

export const send = defineHandler({
  route: "/send",
  method: "POST",
  raw: true,
  handler: () =>
    sendMail({ to: "ada@x.dev", subject: "Hi", html: "<p>Hi</p>" }).then(
      () => new Response("sent"),
      (error) => new Response(error.message, { status: 500 }),
    ),
});
`,
}

export const SMTP_ENV = { SMTP_USER: "ada", SMTP_PASSWORD: "s3cret", DKIM_PRIVATE_KEY: dkim.privateKey }

export const SMTP_DKIM_RECORDS = { "mail._domainkey.acme.dev": dkim.record }

export const smtpConfig = (preset: string, port: number): string => `import mail from "@hamur/mail";
import { env } from "hamur";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({
  framework: "fake",
  preset: ${JSON.stringify(preset)},
  use: [
    mail({
      from: "Acme <hello@acme.dev>",
      transport: { type: "smtp", host: "localhost", port: ${port}, user: env("SMTP_USER"), password: env("SMTP_PASSWORD") },
      dkim: { domain: "acme.dev", selector: "mail", privateKey: env("DKIM_PRIVATE_KEY") },
    }),
  ],
  site: { url: "https://acme.dev" },
}));`

/** An app that mails three recipients at `POST /send` through the `send_email` binding `EMAIL`; `GET /sent` lists what the binding got. */
export const CLOUDFLARE_MAIL_APP = {
  "app/pages/index.ts": `export default () => "home";`,
  "wrangler.jsonc": `{ "name": "fixture", "send_email": [{ "name": "EMAIL" }] }`,
  "server/index.ts": `export { send, sent } from "./send.ts";\n`,
  "server/send.ts": `import { defineHandler, useRuntimeEnv } from "hamur/server";
import { sendMail } from "@hamur/mail/server";

export const send = defineHandler({
  route: "/send",
  method: "POST",
  raw: true,
  handler: () =>
    sendMail({ to: "ada@x.dev", cc: "bob@x.dev", bcc: "eve@x.dev", subject: "Hi", html: "<p>Hi</p>" }).then(
      () => new Response("sent"),
      (error) => new Response(error.message, { status: 500 }),
    ),
});

export const sent = defineHandler({
  route: "/sent",
  method: "GET",
  raw: true,
  handler: () => Response.json((useRuntimeEnv() as any).EMAIL.sent()),
});
`,
}

export const cloudflareMailConfig = `import mail from "@hamur/mail";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({
  framework: "fake",
  preset: "cloudflare",
  use: [mail({ from: "Acme <hello@acme.dev>", transport: { type: "cloudflare", binding: "EMAIL" } })],
  site: { url: "https://acme.dev" },
}));`
