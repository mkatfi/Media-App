import { avatarUrl } from "../../utils";
import "./share.scss";
import Image from "../../assets/img.png";
import { useContext, useEffect, useMemo, useState } from "react";
import { AuthContext } from "../../context/authContext";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { postApi } from "../../api";
import { uploadFile, getErrorMessage } from "../../axios";

const MAX_POST = 500;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const Share = () => {
  const { currentUser } = useContext(AuthContext);
  const queryClient = useQueryClient();
  const [desc, setDesc] = useState("");
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");

  // Preview of the chosen image; the object URL is released when it changes or the component unmounts.
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl]);

  const mutation = useMutation(
    async () => {
      const img = file ? await uploadFile(file) : null;
      return postApi.create({ desc: desc.trim(), img });
    },
    {
      onSuccess: () => {
        setDesc("");
        setFile(null);
        setError("");
        queryClient.invalidateQueries(["posts"]);
      },
      onError: (err) => setError(getErrorMessage(err, "Could not publish your post.")),
    }
  );

  const handleFile = (e) => {
    const chosen = e.target.files?.[0];
    e.target.value = "";
    if (!chosen) return;
    if (!chosen.type.startsWith("image/")) return setError("Please choose an image file.");
    if (chosen.size > MAX_IMAGE_BYTES) return setError("Images must be 5 MB or smaller.");
    setError("");
    setFile(chosen);
  };

  const handleClick = (e) => {
    e.preventDefault();
    if (!desc.trim() && !file) return setError("Write something or add an image first.");
    setError("");
    mutation.mutate();
  };

  return (
    <div className="share">
      <form className="container" onSubmit={handleClick}>
        <div className="top">
          <div className="left">
            <img src={avatarUrl(currentUser.profilePic)} alt="" />
            <input
              type="text"
              aria-label="Create a post"
              placeholder={`What's on your mind ${currentUser.name}?`}
              onChange={(e) => setDesc(e.target.value)}
              value={desc}
              maxLength={MAX_POST}
            />
          </div>
          <div className="right">
            {previewUrl && <img className="file" alt="Selected preview" src={previewUrl} />}
          </div>
        </div>
        <hr />
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="bottom">
          <div className="left">
            <input type="file" id="file" accept="image/*" style={{ display: "none" }} onChange={handleFile} />
            <label htmlFor="file">
              <div className="item">
                <img src={Image} alt="" />
                <span>{file ? "Change image" : "Add Image"}</span>
              </div>
            </label>
            {file && (
              <button type="button" className="remove-image" onClick={() => setFile(null)}>
                Remove image
              </button>
            )}
          </div>
          <div className="right">
            <button type="submit" disabled={mutation.isLoading}>
              {mutation.isLoading ? "Posting…" : "Share"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default Share;
