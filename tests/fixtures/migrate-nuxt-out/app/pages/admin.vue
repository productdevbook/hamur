<script lang="ts">
import type { PageMeta } from "hamur/app";
import auth from "../middleware/auth";

export const meta = { layout: "admin", middleware: [auth] } satisfies PageMeta;
</script>

<script setup lang="ts">
import { useApp } from "@hamur/adapter-vue";

const app = useApp();
</script>

<template>
  <h1>Admin</h1>
</template>
