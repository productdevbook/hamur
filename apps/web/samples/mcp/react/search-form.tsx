export default function SearchForm() {
  return (
    <form action="/search" toolname="search-posts" tooldescription="Search the posts by a word in the title">
      <input name="q" required toolparamdescription="The word to look for" />
      <select name="order" toolparamdescription="Newest first or oldest first">
        <option value="newest">Newest</option>
        <option value="oldest">Oldest</option>
      </select>
      <button type="submit">Search</button>
    </form>
  )
}
