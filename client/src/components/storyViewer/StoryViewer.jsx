import { useContext, useEffect, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import moment from "moment";
import CloseIcon from "@mui/icons-material/Close";
import { AuthContext } from "../../context/authContext";
import { storyApi } from "../../api";
import { avatarUrl, imageUrl } from "../../utils";
import { getErrorMessage } from "../../axios";
import "./storyViewer.scss";

const STORY_MS = 5000;
const TICK_MS = 50;

// Fullscreen story viewer. Moves through stories in order; progress bars cover the current author's stories.
const StoryViewer = ({ stories, startIndex, onClose }) => {
  const { currentUser } = useContext(AuthContext);
  const queryClient = useQueryClient();
  const [index, setIndex] = useState(startIndex);
  const [progress, setProgress] = useState(0); // 0..1 for the current story
  const [paused, setPaused] = useState(false);
  const [showViewers, setShowViewers] = useState(false);
  const [error, setError] = useState("");

  const story = stories[index];
  const isOwner = story.userId === currentUser.id;

  // Stories by the same author that are next to each other form one group.
  let groupStart = index;
  while (groupStart > 0 && stories[groupStart - 1].userId === story.userId) groupStart--;
  let groupEnd = index;
  while (groupEnd < stories.length - 1 && stories[groupEnd + 1].userId === story.userId) groupEnd++;

  const goNext = useCallback(() => {
    if (index < stories.length - 1) {
      setIndex(index + 1);
      setProgress(0);
    } else {
      onClose();
    }
  }, [index, stories.length, onClose]);

  const goPrev = useCallback(() => {
    if (index > 0) {
      setIndex(index - 1);
      setProgress(0);
    } else {
      setProgress(0);
    }
  }, [index]);

  // Record the view once per story. The owner's own views are not recorded.
  const viewMutation = useMutation((id) => storyApi.view(id), {
    onSuccess: () => queryClient.invalidateQueries(["stories"]),
    onError: (err) => setError(getErrorMessage(err, "Could not record this view")),
  });
  useEffect(() => {
    if (!isOwner) viewMutation.mutate(story.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story.id]);

  // Auto-advance.
  useEffect(() => {
    if (paused || showViewers) return undefined;
    const timer = setInterval(() => {
      setProgress((p) => Math.min(1, p + TICK_MS / STORY_MS));
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [index, paused, showViewers]);

  useEffect(() => {
    if (progress >= 1) goNext();
  }, [progress, goNext]);

  // Keyboard: Esc closes, arrows navigate.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") goNext();
      if (e.key === "ArrowLeft") goPrev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goNext, goPrev, onClose]);

  const viewersQuery = useQuery(["storyViewers", story.id], () => storyApi.viewers(story.id), {
    enabled: isOwner && showViewers,
  });

  const deleteMutation = useMutation(() => storyApi.remove(story.id), {
    onSuccess: () => {
      queryClient.invalidateQueries(["stories"]);
      onClose();
    },
    onError: (err) => setError(getErrorMessage(err, "Could not delete the story")),
  });

  const handleDelete = () => {
    setPaused(true);
    if (window.confirm("Delete this story?")) deleteMutation.mutate();
    else setPaused(false);
  };

  const groupIndexes = [];
  for (let i = groupStart; i <= groupEnd; i++) groupIndexes.push(i);

  const viewer = (
    <div className="story-viewer" role="dialog" aria-modal="true" aria-label={`${story.name}'s story`}>
      <div className="story-viewer-stage">
        <div className="sv-progress">
          {groupIndexes.map((i) => (
            <div className="sv-bar" key={i}>
              <div
                className="sv-fill"
                style={{
                  width: i < index ? "100%" : i === index ? `${progress * 100}%` : "0%",
                }}
              />
            </div>
          ))}
        </div>

        <header className="sv-header">
          <img src={avatarUrl(story.profilePic)} alt="" />
          <div>
            <strong>{story.name}</strong>
            <span>{moment(story.createdAt).fromNow()}</span>
          </div>
          <button
            type="button"
            className="sv-icon"
            aria-label={paused ? "Resume story" : "Pause story"}
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? "▶" : "❚❚"}
          </button>
          <button type="button" className="sv-icon" aria-label="Close story" onClick={onClose}>
            <CloseIcon />
          </button>
        </header>

        <img className="sv-image" src={imageUrl(story.img)} alt="" />

        <button type="button" className="sv-zone sv-prev" aria-label="Previous story" onClick={goPrev} />
        <button type="button" className="sv-zone sv-next" aria-label="Next story" onClick={goNext} />

        <footer className="sv-footer">
          {isOwner ? (
            <>
              <button type="button" className="sv-viewers-btn" onClick={() => setShowViewers((s) => !s)}>
                👁 {story.viewCount ?? 0} {story.viewCount === 1 ? "view" : "views"}
              </button>
              <button type="button" className="sv-delete" onClick={handleDelete} disabled={deleteMutation.isLoading}>
                Delete
              </button>
            </>
          ) : null}
          {error && <p className="sv-error" role="alert">{error}</p>}
        </footer>

        {isOwner && showViewers && (
          <div className="sv-viewers" role="region" aria-label="Story viewers">
            {viewersQuery.isLoading && <p>Loading viewers…</p>}
            {viewersQuery.isError && <p>{getErrorMessage(viewersQuery.error, "Could not load viewers")}</p>}
            {viewersQuery.data?.length === 0 && <p>No views yet.</p>}
            {viewersQuery.data?.map((v) => (
              <div className="sv-viewer" key={v.id}>
                <img src={avatarUrl(v.profilePic)} alt="" />
                <span>{v.name}</span>
                <small>{moment(v.viewedAt).fromNow()}</small>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return createPortal(viewer, document.body);
};

export default StoryViewer;
