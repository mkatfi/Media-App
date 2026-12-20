import { useContext, useState } from "react";
import "./comments.scss";
import { AuthContext } from "../../context/authContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { commentApi } from "../../api";
import { getErrorMessage } from "../../axios";
import moment from "moment";
import { avatarUrl } from "../../utils";
import { Link } from "react-router-dom";
import StatusMessage from "../common/StatusMessage";

const MAX_COMMENT = 500;

const Comments = ({ postId }) => {
  const [desc, setDesc] = useState("");
  const [error, setError] = useState("");
  const { currentUser } = useContext(AuthContext);
  const queryClient = useQueryClient();

  const { isLoading, isError, error: loadError, data = [], refetch } = useQuery(
    ["comments", postId],
    () => commentApi.list(postId)
  );

  const refresh = () => {
    queryClient.invalidateQueries(["comments", postId]);
    queryClient.invalidateQueries(["posts"]);
    queryClient.invalidateQueries(["post", postId]);
  };

  const addMutation = useMutation(() => commentApi.create({ postId, desc: desc.trim() }), {
    onSuccess: () => {
      setDesc("");
      setError("");
      refresh();
    },
    onError: (err) => setError(getErrorMessage(err, "Could not post your comment")),
  });

  const deleteMutation = useMutation((id) => commentApi.remove(id), {
    onSuccess: () => {
      setError("");
      refresh();
    },
    onError: (err) => setError(getErrorMessage(err, "Could not delete the comment")),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const text = desc.trim();
    if (!text) return setError("Write a comment first.");
    if (text.length > MAX_COMMENT) return setError(`Comments can be at most ${MAX_COMMENT} characters.`);
    addMutation.mutate();
  };

  return (
    <div className="comments">
      <form className="write" onSubmit={handleSubmit}>
        <img src={avatarUrl(currentUser.profilePic)} alt="" />
        <input
          type="text"
          placeholder="write a comment"
          aria-label="Write a comment"
          value={desc}
          maxLength={MAX_COMMENT}
          onChange={(e) => setDesc(e.target.value)}
        />
        <button type="submit" disabled={addMutation.isLoading}>
          {addMutation.isLoading ? "Sending…" : "Send"}
        </button>
      </form>
      {error && <p className="form-error" role="alert">{error}</p>}

      {isLoading && <StatusMessage>Loading comments…</StatusMessage>}
      {isError && (
        <StatusMessage tone="error" action="Try again" onAction={() => refetch()}>
          {getErrorMessage(loadError, "Could not load comments.")}
        </StatusMessage>
      )}
      {!isLoading && !isError && data.length === 0 && <StatusMessage>No comments yet. Be the first!</StatusMessage>}

      {data.map((comment) => (
        <div className="comment" key={comment.id}>
          <img src={avatarUrl(comment.profilePic)} alt="" />
          <div className="info">
            <Link to={`/profile/${comment.userId}`} style={{ color: "inherit", textDecoration: "none" }}>
              <span>{comment.name}</span>
            </Link>
            <p>{comment.desc}</p>
          </div>
          <span className="date">{moment(comment.createdAt).fromNow()}</span>
          {comment.userId === currentUser.id && (
            <button
              type="button"
              className="comment-delete"
              aria-label="Delete comment"
              title="Delete comment"
              disabled={deleteMutation.isLoading}
              onClick={() => {
                if (window.confirm("Delete this comment?")) deleteMutation.mutate(comment.id);
              }}
            >
              ✕
            </button>
          )}
        </div>
      ))}
    </div>
  );
};

export default Comments;
