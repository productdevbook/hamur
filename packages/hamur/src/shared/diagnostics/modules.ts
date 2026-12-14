import { join } from "./row.ts"
import { DIAGNOSTICS as alpine } from "./alpine.ts"
import { DIAGNOSTICS as auth } from "./auth.ts"
import { DIAGNOSTICS as blob } from "./blob.ts"
import { DIAGNOSTICS as content } from "./content.ts"
import { DIAGNOSTICS as css } from "./css.ts"
import { DIAGNOSTICS as db } from "./db.ts"
import { DIAGNOSTICS as devtools } from "./devtools.ts"
import { DIAGNOSTICS as fonts } from "./fonts.ts"
import { DIAGNOSTICS as i18n } from "./i18n.ts"
import { DIAGNOSTICS as icon } from "./icon.ts"
import { DIAGNOSTICS as image } from "./image.ts"
import { DIAGNOSTICS as ogImage } from "./og-image.ts"
import { DIAGNOSTICS as pwa } from "./pwa.ts"
import { DIAGNOSTICS as scripts } from "./scripts.ts"
import { DIAGNOSTICS as seo } from "./seo.ts"
import { DIAGNOSTICS as testUtils } from "./test-utils.ts"
import { DIAGNOSTICS as viteCompat } from "./vite-compat.ts"
import { DIAGNOSTICS as mail } from "./mail.ts"
import { DIAGNOSTICS as notifications } from "./notifications.ts"
import { DIAGNOSTICS as tailwind } from "./tailwind.ts"

export const MODULES = /* @__PURE__ */ join(
  alpine,
  auth,
  blob,
  content,
  css,
  db,
  devtools,
  fonts,
  i18n,
  icon,
  image,
  ogImage,
  pwa,
  scripts,
  seo,
  testUtils,
  viteCompat,
  mail,
  notifications,
  tailwind,
)
