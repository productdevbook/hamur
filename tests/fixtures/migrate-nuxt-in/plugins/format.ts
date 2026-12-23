export default defineNuxtPlugin(() => ({
  provide: { upper: (text: string) => text.toUpperCase() },
}));
