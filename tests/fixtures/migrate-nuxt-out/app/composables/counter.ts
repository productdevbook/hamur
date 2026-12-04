import { useState } from "@hamur/adapter-vue";
import { computed } from "vue";

export function useCounter() {
  const count = useState("count", () => 0);
  // useCookie in a comment is not a use
  const label = "useRoute in a string is not a use";
  return computed(() => `${count.value} ${label}`);
}
