import { useContext, useRef, useState } from "react";
import "./stories.scss";
import { AuthContext } from "../../context/authContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { storyApi } from "../../api";
import { uploadFile, getErrorMessage } from "../../axios";
import { avatarUrl, imageUrl } from "../../utils";
import StatusMessage from "../common/StatusMessage";
import StoryViewer from "../storyViewer/StoryViewer";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const Stories = () => {
  const { currentUser } = useContext(AuthContext);
  const fileInput = useRef(null);
  const queryClient = useQueryClient();
  const [viewerIndex, setViewerIndex] = useState(null);
  const [error, setError] = useState("");

  const { isLoading, isError, error: loadError, data = [], refetch } = useQuery(["stories"], storyApi.list);

  const addMutation = useMutation(
    async (file) => storyApi.create(await uploadFile(file)),
    {
      onSuccess: () => {
        setError("");
        queryClient.invalidateQueries(["stories"]);
      },
      onError: (err) => setError(getErrorMessage(err, "Could not add your story")),
    }
  );

  const deleteMutation = useMutation((id) => storyApi.remove(id), {
    onSuccess: () => {
      setError("");
      queryClient.invalidateQueries(["stories"]);
    },
    onError: (err) => setError(getErrorMessage(err, "Could not delete the story")),
  });

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Stories must be images.");
    if (file.size > MAX_IMAGE_BYTES) return setError("Images must be 5 MB or smaller.");
    addMutation.mutate(file);
  };

  const handleDelete = (e, story) => {
    e.stopPropagation();
    if (window.confirm("Delete this story?")) deleteMutation.mutate(story.id);
  };

  return (
    <>
      <div className="stories">
        <div className="story">
          <img src={avatarUrl(currentUser.profilePic)} alt="" />
          <span>{currentUser.name}</span>
          <input type="file" accept="image/*" ref={fileInput} style={{ display: "none" }} onChange={handleFile} />
          <button type="button" aria-label="Add story" onClick={() => fileInput.current.click()} disabled={addMutation.isLoading}>
            +
          </button>
        </div>

        {isLoading && <StatusMessage>Loading stories…</StatusMessage>}
        {isError && (
          <StatusMessage tone="error" action="Try again" onAction={() => refetch()}>
            {getErrorMessage(loadError, "Could not load stories.")}
          </StatusMessage>
        )}

        {data.map((story, index) => (
          <div
            className="story story-tile"
            key={story.id}
            role="button"
            tabIndex={0}
            aria-label={`View ${story.name}'s story`}
            onClick={() => setViewerIndex(index)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setViewerIndex(index);
              }
            }}
          >
            <img src={imageUrl(story.img)} alt="" />
            <span>{story.name}</span>
            {story.userId === currentUser.id && (
              <button
                type="button"
                className="story-delete"
                title="Delete story"
                aria-label="Delete story"
                onClick={(e) => handleDelete(e, story)}
              >
                ✕
              </button>
            )}
          </div>
        ))}
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}

      {viewerIndex !== null && data[viewerIndex] && (
        <StoryViewer stories={data} startIndex={viewerIndex} onClose={() => setViewerIndex(null)} />
      )}
    </>
  );
};

export default Stories;
