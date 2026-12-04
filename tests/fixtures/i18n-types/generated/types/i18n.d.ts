declare module "@hamur/i18n" {
  interface HamurI18nMessages {
    "home.title": {};
    "home.hello": { "name": string | number };
    "cart.items": { "count": number };
    "posts.at": { "at": Date | number };
    "status.pick": { "s": "open" | "closed" | (string & {}) };
    "status.open": {};
    "status.closed": {};
  }
  interface HamurI18nLocales {
    "en": true;
    "fr": true;
    "ar": true;
  }
}
export {};
