import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <hamur-infinite-scroll class="infinite-scroll" id="posts">
    <div class="infinite-scroll-scroller">
      <hamur-infinite-scroll-feed class="infinite-scroll-feed" aria-label="Posts">
      </hamur-infinite-scroll-feed>
      <hamur-infinite-scroll-sentinel class="infinite-scroll-edge">
        <hamur-infinite-scroll-loading class="infinite-scroll-status">
          Loading more posts…
        </hamur-infinite-scroll-loading>
      </hamur-infinite-scroll-sentinel>
    </div>
  </hamur-infinite-scroll>
  <p class="muted" id="posts-count">10 posts loaded</p>
</div>

<style>
  hamur-infinite-scroll,
  hamur-infinite-scroll-feed,
  hamur-infinite-scroll-sentinel {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/infinite-scroll')
      const document = webDocument(el)

      const topics = [
        'The build now caches its dependencies between runs.',
        'A smaller bundle for the date picker, with the same API.',
        'Keyboard users can reach every control without a mouse.',
        'The release notes list what changed since the last tag.',
        'Dark mode follows the system setting unless it is overridden.',
      ]
      const root = document.querySelector('#posts')
      const feed = root.querySelector('hamur-infinite-scroll-feed')
      const count = document.querySelector('#posts-count')
      let loaded = 0

      function append(amount: number) {
        for (let index = 0; index < amount; index += 1) {
          const id = loaded + 1
          const article = document.createElement('hamur-infinite-scroll-article')
          article.className = 'infinite-scroll-article'
          article.index = loaded
          article.setAttribute('aria-labelledby', `infinite-scroll-${id}`)
          const title = document.createElement('h4')
          title.id = `infinite-scroll-${id}`
          title.className = 'infinite-scroll-title'
          title.textContent = `Post ${id}`
          const body = document.createElement('p')
          body.className = 'infinite-scroll-body'
          body.textContent = topics[id % topics.length]
          article.append(title, body)
          feed.append(article)
          loaded += 1
        }
        count.textContent = `${loaded} posts loaded`
        root.hasMore = loaded < 1000
      }

      append(10)
      // The Root waits for the promise `onLoadMore` returns before it asks again.
      root.onLoadMore = () =>
        new Promise((resolve) => setTimeout(resolve, 400)).then(() => append(10))
    })()
  },
})
