import { avatarUrl, imageUrl } from "../../utils";
import "./post.scss";
import FavoriteBorderOutlinedIcon from "@mui/icons-material/FavoriteBorderOutlined";
import FavoriteOutlinedIcon from "@mui/icons-material/FavoriteOutlined";
import TextsmsOutlinedIcon from "@mui/icons-material/TextsmsOutlined";
import ShareOutlinedIcon from "@mui/icons-material/ShareOutlined";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import { Link } from "react-router-dom";
import Comments from "../comments/Comments";
import { useState, useContext, useEffect } from "react";
import moment from "moment";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { likeApi, postApi } from "../../api";
import { getErrorMessage } from "../../axios";
import { AuthContext } from "../../context/authContext";

const MAX_POST = 500;

const Post = ({ post, defaultCommentsOpen = false, onDeleted }) => {
  const { currentUser } = useContext(AuthContext);
  const queryClient = useQueryClient();
  const [commentsOpen, setCommentsOpen] = useState(defaultCommentsOpen);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(post.desc || "");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const isOwner = post.userId === currentUser.id;

  // Clear the "link copied" message after a moment.
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 2500);
    return () => clearTimeout(t);
  }, [notice]);

  const refresh = () => {
    queryClient.invalidateQueries(["posts"]);
    queryClient.invalidateQueries(["post", post.id]);
  };

  const likeMutation = useMutation(
    (liked) => (liked ? likeApi.remove(post.id) : likeApi.add(post.id)),
    { onSuccess: refresh, onError: (err) => setError(getErrorMessage(err, "Could not update the like")) }
  );

  const editMutation = useMutation((desc) => postApi.update(post.id, { desc }), {
    onSuccess: () => {
      setEditing(false);
      setError("");
      refresh();
    },
    onError: (err) => setError(getErrorMessage(err, "Could not save your changes")),
  });

  const deleteMutation = useMutation(() => postApi.remove(post.id), {
    onSuccess: () => {
      queryClient.removeQueries(["post", post.id]);
      refresh();
      onDeleted?.();
    },
    onError: (err) => setError(getErrorMessage(err, "Could not delete this post")),
  });

  const handleDelete = () => {
    setMenuOpen(false);
    if (window.confirm("Delete this post? This cannot be undone.")) deleteMutation.mutate();
  };

  const handleSave = () => {
    const text = draft.trim();
    if (!text && !post.img) return setError("A post needs text or an image.");
    if (text.length > MAX_POST) return setError(`Posts can be at most ${MAX_POST} characters.`);
    editMutation.mutate(text);
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/post/${post.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${post.name} on lamasocial`, url });
      } else {
        await navigator.clipboard.writeText(url);
        setNotice("Link copied to clipboard");
      }
    } catch (err) {
      if (err.name !== "AbortError") setError("Could not share this post");
    }
  };

  return (
    <article className="post">
      <div className="container">
        <div className="user">
          <div className="userInfo">
            <img src={avatarUrl(post.profilePic)} alt="" />
            <div className="details">
              <Link to={`/profile/${post.userId}`} style={{ textDecoration: "none", color: "inherit" }}>
                <span className="name">{post.name}</span>
              </Link>
              <span className="date">
                <Link to={`/post/${post.id}`} className="date-link">
                  {moment(post.createdAt).fromNow()}
                </Link>
                {post.updatedAt && " · edited"}
              </span>
            </div>
          </div>
          {isOwner && (
            <div className="post-menu">
              <button
                type="button"
                className="menu-toggle"
                aria-label="Post options"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
              >
                <MoreHorizIcon />
              </button>
              {menuOpen && (
                <div className="menu-list" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setDraft(post.desc || "");
                      setEditing(true);
                    }}
                  >
                    Edit post
                  </button>
                  <button type="button" role="menuitem" className="danger" onClick={handleDelete}>
                    Delete post
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="content">
          {editing ? (
            <div className="edit-box">
              <textarea
                value={draft}
                maxLength={MAX_POST}
                onChange={(e) => setDraft(e.target.value)}
                aria-label="Edit post text"
                rows={3}
              />
              <div className="edit-actions">
                <span className="counter">{draft.length}/{MAX_POST}</span>
                <button type="button" onClick={() => { setEditing(false); setError(""); }}>
                  Cancel
                </button>
                <button type="button" onClick={handleSave} disabled={editMutation.isLoading}>
                  {editMutation.isLoading ? "Saving…" : "Save"}
                </button>
              </div>
            </div>
          ) : (
            <p>{post.desc}</p>
          )}
          {post.img && <img src={imageUrl(post.img)} alt={`Attachment from ${post.name}`} />}
        </div>

        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p className="post-notice" role="status">{notice}</p>}

        <div className="info">
          <button
            type="button"
            className="item"
            aria-pressed={post.likedByMe}
            aria-label={post.likedByMe ? "Unlike" : "Like"}
            onClick={() => likeMutation.mutate(post.likedByMe)}
            disabled={likeMutation.isLoading}
          >
            {post.likedByMe ? (
              <FavoriteOutlinedIcon style={{ color: "red" }} />
            ) : (
              <FavoriteBorderOutlinedIcon />
            )}
            {post.likesCount} {post.likesCount === 1 ? "Like" : "Likes"}
          </button>
          <button type="button" className="item" onClick={() => setCommentsOpen(!commentsOpen)}>
            <TextsmsOutlinedIcon />
            {post.commentsCount} {post.commentsCount === 1 ? "Comment" : "Comments"}
          </button>
          <button type="button" className="item" onClick={handleShare}>
            <ShareOutlinedIcon />
            Share
          </button>
        </div>
        {commentsOpen && <Comments postId={post.id} />}
      </div>
    </article>
  );
};

export default Post;
