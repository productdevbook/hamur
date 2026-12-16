import type { DiagnosticRow } from "hamur/kit"

export const DIAGNOSTICS = {
  HAMUR_E6701: {
    title: "A mail option has an invalid value",
    message: "{subject} must be {expected} (got {shown})",
    cause: "A `mail` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6702: {
    title: "A build has no mail transport",
    message: "@hamur/mail needs mail.transport on the {preset} preset; outbox is for hamur dev and tests",
    cause: "`mail.transport` is not set, and only `hamur dev` and tests fall back to the `outbox` transport.",
    fix: "Set `mail.transport` to the transport the deployment sends with, such as `smtp` or `resend`.",
  },
  HAMUR_E6703: {
    title: "@hamur/mail is used without site.url",
    message: "@hamur/mail needs site.url: a mail holds absolute links",
    cause:
      "A mail is read outside the site, so its links and its Message-ID need the site's origin, and `site.url` is not set.",
    fix: "Set `site.url` in `hamur.config.ts`, or `HAMUR_SITE_URL` in the build's environment.",
  },
  HAMUR_W6704: {
    title: "A build writes mail to the outbox",
    message: "mail.transport is outbox in a build: messages are written to {dir} and never sent",
    cause: "`mail.transport` is `outbox` in a build, so every message lands in files and none is delivered.",
    fix: "Set `mail.transport` to a sending transport, and use `outbox` only where the config function's `dev` is true.",
  },
  HAMUR_E6705: {
    title: "An SMTP port Workers do not use",
    message: "mail.transport smtp on the {preset} preset uses ports 465 or 587; Workers refuse port 25 (got {port})",
    cause: "`mail.transport.port` is not 465 or 587, the ports SMTP uses on Cloudflare Workers.",
    fix: "Set `mail.transport.port` to 587 (STARTTLS) or 465 (TLS), whichever the relay offers.",
  },
  HAMUR_E6706: {
    title: "The mail outbox on a preset without files",
    message: "mail.transport outbox writes files, which the {preset} preset has none of",
    cause: "The `outbox` transport writes each message to files, and Cloudflare Workers have no file system.",
    fix: "Set `mail.transport` to a sending transport, and use `outbox` only where the config function's `dev` is true.",
  },
  HAMUR_W6707: {
    title: "A mail template has a style block",
    message: "{file} has a <style> block; mail clients drop it, so write styles inline",
    cause: "The template's styles are in a `<style>` block, which mail clients remove from a message.",
    fix: "Write each style in the element's `style` attribute and remove the block.",
  },
  HAMUR_E6708: {
    title: "The Cloudflare mail transport on another preset",
    message: "mail.transport cloudflare runs on the cloudflare preset only (got {preset})",
    cause:
      "The `cloudflare` transport sends through a Worker's `send_email` binding, which only the `cloudflare` preset has.",
    fix: "Build for the `cloudflare` preset, or set `mail.transport` to `smtp` or an HTTP provider.",
  },
  HAMUR_E6709: {
    title: "A mail binding the wrangler config does not declare",
    message:
      "mail.transport.binding {binding} is not a send_email binding of the app's wrangler config; add send_email: [{{ name: {binding} }}]",
    cause: "`mail.transport.binding` names a binding that the app's wrangler config has no `send_email` entry for.",
    fix: 'Add `send_email: [{ "name": "<name>" }]` to the wrangler config, or set `mail.transport.binding` to a declared one.',
  },
  HAMUR_W6710: {
    title: "DKIM keys on a mail transport that does not read them",
    message: "mail.dkim is read by the smtp transport only",
    cause: "`mail.dkim` is set, and `mail.transport` is not `smtp`. The HTTP providers and Cloudflare sign themselves.",
    fix: "Remove `mail.dkim` and set up DKIM at the provider, or send through `smtp`.",
  },
  HAMUR_E6711: {
    title: "sendMail got an invalid message",
    message: "{subject} must be {expected} (got {shown})",
    cause:
      "`sendMail` got an address, header, attachment, subject or option it does not accept. The message names the field and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E6712: {
    title: "sendMail names a template that does not exist",
    message: "No mail template {template} (templates: {templates})",
    cause: "`template` is not the name of a file in `app/mail/`.",
    fix: "Use a name from the list in the message, or write the template.",
  },
  HAMUR_E6713: {
    title: "@hamur/mail has no transport in this run",
    message: "@hamur/mail has no mail.transport in this run",
    cause: "The run has no `mail.transport` and is not one that falls back to `outbox`.",
    fix: "Set `mail.transport`.",
  },
  HAMUR_E6714: {
    title: "The send_email binding of the Cloudflare mail transport is not in env",
    message:
      'The cloudflare mail transport found no send_email binding "{binding}" in env (mail.transport.binding; declare it in send_email of the wrangler config)',
    cause: "The `cloudflare` transport found no value for its binding in the Worker's `env`.",
    fix: "Declare the binding in `send_email` of the wrangler config, and set `mail.transport.binding` to its name.",
  },
  HAMUR_E6715: {
    title: "mail.dkim.privateKey is not a PKCS #8 RSA key",
    message: "mail.dkim.privateKey must be a PKCS #8 RSA private key in PEM",
    cause: "The key of `mail.dkim` is not a PEM that holds a PKCS #8 RSA private key.",
    fix: "Give a PKCS #8 RSA private key in PEM.",
  },
  HAMUR_E6716: {
    title: "@hamur/mail/test has no outbox to read",
    message:
      "@hamur/mail/test: no outbox to read; call setup() from hamur/test in this file or run the tests with the hamur/test/preload",
    cause: "The test did not run `setup()` of `hamur/test`, so the outbox's folder is unknown.",
    fix: "Call `setup()` in the file, or run the tests with `hamur/test/preload`.",
  },
  HAMUR_E6717: {
    title: "A mail option has an invalid value (wrong value without the value)",
    message: "{subject} must be {expected}",
    cause: "A `mail` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6718: {
    title: "A mail option has an invalid value (unknown key)",
    message: "{subject} has no {name} (it takes: {allowed})",
    cause: "A `mail` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6719: {
    title: 'A mail option has an invalid value (mail.transport.… is required on the "…" transport)',
    message: 'mail.transport.{key} is required on the "{type}" transport',
    cause: "A `mail` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6720: {
    title: "A mail option has an invalid value (mail.transport.secure false is allowed for localhost only (got …))",
    message: "mail.transport.secure false is allowed for localhost only (got {host})",
    cause: "A `mail` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6721: {
    title: "A mail option has an invalid value (mail.transport.… is required with mail.transport.…)",
    message: "mail.transport.{key} is required with mail.transport.{other}",
    cause: "A `mail` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6722: {
    title: "A mail option has an invalid value (mail.dkim.… is required)",
    message: "mail.dkim.{key} is required",
    cause: "A `mail` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6723: {
    title: "sendMail got an invalid message (value not accepted)",
    message: "{subject} {value} is not {expected}",
    cause:
      "`sendMail` got an address, header, attachment, subject or option it does not accept. The message names the field and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E6724: {
    title: "sendMail got an invalid message (missing requirement)",
    message: "{subject} needs {requirement}",
    cause:
      "`sendMail` got an address, header, attachment, subject or option it does not accept. The message names the field and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E6725: {
    title: "sendMail got an invalid message (sendMail headers[…] is not a header name)",
    message: "sendMail headers[{name}] is not a header name",
    cause:
      "`sendMail` got an address, header, attachment, subject or option it does not accept. The message names the field and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E6726: {
    title: "sendMail got an invalid message (header with its own option)",
    message: "sendMail headers cannot set {lower}; use the {option} option",
    cause:
      "`sendMail` got an address, header, attachment, subject or option it does not accept. The message names the field and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E6727: {
    title: "sendMail got an invalid message (sendMail headers[…] holds a line break)",
    message: "sendMail headers[{name}] holds a line break",
    cause:
      "`sendMail` got an address, header, attachment, subject or option it does not accept. The message names the field and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E6728: {
    title: "sendMail got an invalid message (wrong value without the value)",
    message: "{subject} must be {expected}",
    cause:
      "`sendMail` got an address, header, attachment, subject or option it does not accept. The message names the field and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E6729: {
    title: "sendMail got an invalid message (sendMail subject holds a line break)",
    message: "sendMail subject holds a line break",
    cause:
      "`sendMail` got an address, header, attachment, subject or option it does not accept. The message names the field and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E6730: {
    title: "sendMail got an invalid message (sendMail takes template or html, not both)",
    message: "sendMail takes template or html, not both",
    cause:
      "`sendMail` got an address, header, attachment, subject or option it does not accept. The message names the field and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E6731: {
    title: "sendMail got an invalid message (header Hamur writes)",
    message: "sendMail headers cannot set {lower}; Hamur writes it",
    cause:
      "`sendMail` got an address, header, attachment, subject or option it does not accept. The message names the field and what it expects.",
    fix: "Pass the value the message asks for.",
  },
} as const satisfies Record<string, DiagnosticRow>
