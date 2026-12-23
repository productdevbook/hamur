<script lang="ts">
import type { PageMeta } from "hamur/app";
import auth from "../middleware/auth";

export const meta = { layout: "admin", middleware: [auth] } satisfies PageMeta;
</script>

<script setup lang="ts">
import { useApp } from "@hamur/adapter-vue";

const { upper: $upper } = useApp();
const app = useApp();
const title = app.upper("admin");
</script>

<template>
  <h1>{{ $upper("the") }} {{ title }}</h1>
</template>
