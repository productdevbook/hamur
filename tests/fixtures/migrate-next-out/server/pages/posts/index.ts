import { defineHandler } from "hamur/server";

const getServerSideProps = async () => {
  return { posts: [{ id: "1", title: "First post, listed by getServerSideProps" }] };
};

export const loadPostsIndex = defineHandler({ method: "GET", handler: getServerSideProps });
