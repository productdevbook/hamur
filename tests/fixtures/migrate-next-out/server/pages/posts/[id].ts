import { redirect } from "hamur/app";
import { createError, defineHandler } from "hamur/server";

const getServerSideProps = async ({ params }) => {
  const id = String(params?.id);
  if (id === "0") throw createError({ status: 404 });
  if (id === "old") throw redirect("/posts/1", 308);
  return { post: { id, title: `Post ${id}, read by getServerSideProps` } };
};

export const loadPostsId = defineHandler({ method: "GET", handler: getServerSideProps });
