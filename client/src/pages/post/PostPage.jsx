import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { postApi } from "../../api";
import { getErrorMessage } from "../../axios";
import Post from "../../components/post/Post";
import StatusMessage from "../../components/common/StatusMessage";
import "./post.scss";

// Single post, opened from a shared link. Comments start open.
const PostPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const postId = Number(id);
  const validId = Number.isInteger(postId) && postId > 0;

  const { data, isLoading, isError, error, refetch } = useQuery(
    ["post", postId],
    () => postApi.get(postId),
    { enabled: validId, retry: false }
  );

  if (!validId) return <StatusMessage tone="error">This post link is not valid.</StatusMessage>;
  if (isLoading) return <StatusMessage>Loading post…</StatusMessage>;
  if (isError) {
    const notFound = error?.response?.status === 404;
    return (
      <StatusMessage
        tone="error"
        action={notFound ? undefined : "Try again"}
        onAction={() => refetch()}
      >
        {notFound ? "This post does not exist or was deleted." : getErrorMessage(error, "Could not load this post.")}
      </StatusMessage>
    );
  }
  return (
    <div className="post-page">
      <Post post={data} defaultCommentsOpen onDeleted={() => navigate("/", { replace: true })} />
    </div>
  );
};

export default PostPage;
