export const getServerSideProps = async () => {
  return { props: { posts: [{ id: "1", title: "First post, listed by getServerSideProps" }] } };
};

export default function Posts({ posts }: { posts: Array<{ id: string; title: string }> }) {
  return (
    <ul>
      {posts.map((post) => (
        <li key={post.id}>{post.title}</li>
      ))}
    </ul>
  );
}
