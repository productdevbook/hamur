<script setup lang="ts">
import { Form, Link, Outlet, useData } from "@hamur/adapter-vue"
import { k78SignOut } from "#server"

const data = useData()
</script>

<template>
  <main>
    <h1>K78 chain</h1>
    <p>Data: {{ JSON.stringify(data) }}</p>
    <p><Link to="/k78-chain/a">Chain a</Link></p>
    <p><Link to="/k78-chain/b">Chain b</Link></p>
    <p><Link to="/k78">K78 hub</Link></p>
    <Form :action="k78SignOut"><button>Sign out</button></Form>
    <Outlet />
  </main>
</template>
