# Browser Rendering

The `browser` binding starts a headless browser on Cloudflare, which you drive with Cloudflare's build of Puppeteer. Declare the binding:

@include samples/wrangler-ai.jsonc

`browser` is one of the kinds the typed env does not describe: `env.BROWSER` is `unknown`, and typegen warns once (`the wrangler config binds "browser", which Hamur does not type; its bindings are typed unknown on event.runtime.env`). Install `@cloudflare/puppeteer` in the app and pass the binding to `puppeteer.launch`; the handler narrows `env.BROWSER` the way the other recipes narrow their bindings.

@include samples/server/cloudflare-browser.ts

The sample's `@cloudflare/puppeteer` types are a minimal declaration, so the file compiles in the documentation without the package:

@include samples/server/cloudflare-puppeteer.d.ts

Drop that declaration once the package is installed. A browser session is a billed, limited resource: close it in a `finally`, as the sample does, and guard the route. Browser Rendering is not available in `hamur dev`, where `env.BROWSER` is absent and the handler answers 501.
