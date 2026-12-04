<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"
  import { createMutation, createQuery, useQueryClient } from "@tanstack/svelte-query"
  import { addTodo, listTodos } from "#server"
  import type { Route } from "./+types/tanstack-query"

  const seed = useData<Route.Name>()
  const queryClient = useQueryClient()
  let title = $state("")
  const todos = createQuery(() => ({
    queryKey: ["todos"],
    queryFn: () => listTodos(),
    initialData: seed.value.todos,
    staleTime: 30_000,
  }))
  const add = createMutation(() => ({
    mutationFn: (value: string) => addTodo({ title: value }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["todos"] }),
  }))

  function submit(event: SubmitEvent) {
    event.preventDefault()
    add.mutate(title)
    title = ""
  }
</script>

<main>
  <h1>TanStack Query</h1>
  <ul>
    {#each todos.data as todo (todo.id)}
      <li>{todo.title}</li>
    {/each}
  </ul>
  <form onsubmit={submit}>
    <input bind:value={title} />
    <button disabled={add.isPending}>Add</button>
  </form>
</main>
