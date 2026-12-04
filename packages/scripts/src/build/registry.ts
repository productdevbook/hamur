import { createResolver } from "hamur/kit"
import clarity from "../registry/clarity.ts"
import cloudflareWebAnalytics from "../registry/cloudflare-web-analytics.ts"
import crisp from "../registry/crisp.ts"
import fathomAnalytics from "../registry/fathom-analytics.ts"
import googleAnalytics from "../registry/google-analytics.ts"
import googleMaps from "../registry/google-maps.ts"
import googleRecaptcha from "../registry/google-recaptcha.ts"
import ahrefsAnalytics from "../registry/ahrefs-analytics.ts"
import bingUet from "../registry/bing-uet.ts"
import blueskyEmbed from "../registry/bluesky-embed.ts"
import calendly from "../registry/calendly.ts"
import databuddy from "../registry/databuddy.ts"
import googleAdsense from "../registry/google-adsense.ts"
import googleSignIn from "../registry/google-sign-in.ts"
import instagramEmbed from "../registry/instagram-embed.ts"
import leaflet from "../registry/leaflet.ts"
import lemonSqueezy from "../registry/lemon-squeezy.ts"
import linkedinInsight from "../registry/linkedin-insight.ts"
import maplibre from "../registry/maplibre.ts"
import mixpanel from "../registry/mixpanel.ts"
import npm from "../registry/npm.ts"
import paypal from "../registry/paypal.ts"
import redditPixel from "../registry/reddit-pixel.ts"
import rybbit from "../registry/rybbit.ts"
import segment from "../registry/segment.ts"
import snapchatPixel from "../registry/snapchat-pixel.ts"
import speedcurve from "../registry/speedcurve.ts"
import tawk from "../registry/tawk.ts"
import tiktokPixel from "../registry/tiktok-pixel.ts"
import usercentrics from "../registry/usercentrics.ts"
import xEmbed from "../registry/x-embed.ts"
import xPixel from "../registry/x-pixel.ts"
import googleTagManager from "../registry/google-tag-manager.ts"
import hotjar from "../registry/hotjar.ts"
import intercom from "../registry/intercom.ts"
import matomoAnalytics from "../registry/matomo-analytics.ts"
import metaPixel from "../registry/meta-pixel.ts"
import plausibleAnalytics from "../registry/plausible-analytics.ts"
import posthog from "../registry/posthog.ts"
import stripe from "../registry/stripe.ts"
import umamiAnalytics from "../registry/umami-analytics.ts"
import vercelAnalytics from "../registry/vercel-analytics.ts"
import vimeoPlayer from "../registry/vimeo-player.ts"
import youtubePlayer from "../registry/youtube-player.ts"
import type { ScriptRegistryEntry } from "../types.ts"

/** The built-in entries in the table's order, for the build only; the client imports a configured entry's own file. */
export const BUILT_IN: ScriptRegistryEntry[] = [
  googleAnalytics,
  googleTagManager,
  plausibleAnalytics,
  umamiAnalytics,
  fathomAnalytics,
  cloudflareWebAnalytics,
  vercelAnalytics,
  posthog,
  matomoAnalytics,
  clarity,
  hotjar,
  metaPixel,
  stripe,
  intercom,
  crisp,
  youtubePlayer,
  vimeoPlayer,
  googleMaps,
  googleRecaptcha,
  ahrefsAnalytics,
  bingUet,
  blueskyEmbed,
  calendly,
  databuddy,
  googleAdsense,
  googleSignIn,
  instagramEmbed,
  leaflet,
  lemonSqueezy,
  linkedinInsight,
  maplibre,
  mixpanel,
  npm,
  paypal,
  redditPixel,
  rybbit,
  segment,
  snapchatPixel,
  speedcurve,
  tiktokPixel,
  tawk,
  usercentrics,
  xEmbed,
  xPixel,
]

/** `googleAnalytics` → `<package>/src/registry/google-analytics.ts`. */
export const entryFile = (name: string): string =>
  createResolver(import.meta.url).resolve(
    `../registry/${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}.ts`,
  )
