import Post from "../post/Post";
import "./posts.scss";
import { useInfiniteQuery } from "@tanstack/react-query";
import { postApi } from "../../api";
import { getErrorMessage } from "../../axios";
import StatusMessage from "../common/StatusMessage";

// Feed (no userId), a profile's posts, or a profile's media posts.
const Posts = ({ userId, media = false, emptyText = "No posts yet." }) => {
  const queryKey = ["posts", userId ?? "feed", media ? "media" : "all"];
  const { data, isLoading, isError, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useInfiniteQuery(
      queryKey,
      ({ pageParam }) => postApi.list({ userId, media, cursor: pageParam, limit: 10 }),
      { getNextPageParam: (last) => last.nextCursor ?? undefined }
    );

  // Pages can overlap when posts are added while scrolling; show each post once.
  const seen = new Set();
  const posts = (data?.pages.flatMap((p) => p.items) ?? []).filter((p) => {
    if (seen.has(p.id)) return false;
    seen.add(p.id);
    return true;
  });

  if (isLoading) return <StatusMessage>Loading posts…</StatusMessage>;
  if (isError)
    return (
      <StatusMessage tone="error" action="Try again" onAction={() => refetch()}>
        {getErrorMessage(error, "Could not load posts.")}
      </StatusMessage>
    );
  if (posts.length === 0) return <StatusMessage>{emptyText}</StatusMessage>;

  return (
    <div className="posts">
      {posts.map((post) => (
        <Post post={post} key={post.id} />
      ))}
      {hasNextPage && (
        <button
          type="button"
          className="load-more"
          onClick={() => fetchNextPage()}
          disabled={isFetchingNextPage}
        >
          {isFetchingNextPage ? "Loading…" : "Load more"}
        </button>
      )}
    </div>
  );
};

export default Posts;
