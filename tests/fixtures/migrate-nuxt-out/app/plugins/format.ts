import { definePlugin } from "hamur/app";

export default definePlugin(() => ({
  provide: { upper: (text: string) => text.toUpperCase() },
}));
