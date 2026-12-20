import { avatarUrl, coverUrl } from "../../utils";
import { useContext, useEffect, useMemo, useState } from "react";
import { uploadFile, getErrorMessage } from "../../axios";
import { userApi } from "../../api";
import "./update.scss";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import { AuthContext } from "../../context/authContext";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const Update = ({ setOpenUpdate }) => {
  const { currentUser, updateCurrentUser } = useContext(AuthContext);
  const queryClient = useQueryClient();
  const [cover, setCover] = useState(null);
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");
  const [texts, setTexts] = useState({
    email: currentUser.email || "",
    name: currentUser.name || "",
    city: currentUser.city || "",
    website: currentUser.website || "",
    bio: currentUser.bio || "",
  });

  const coverPreview = useMemo(() => (cover ? URL.createObjectURL(cover) : null), [cover]);
  const profilePreview = useMemo(() => (profile ? URL.createObjectURL(profile) : null), [profile]);
  useEffect(() => () => coverPreview && URL.revokeObjectURL(coverPreview), [coverPreview]);
  useEffect(() => () => profilePreview && URL.revokeObjectURL(profilePreview), [profilePreview]);

  const handleChange = (e) => {
    setTexts((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const pickImage = (setter) => (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Please choose an image file.");
    if (file.size > MAX_IMAGE_BYTES) return setError("Images must be 5 MB or smaller.");
    setError("");
    setter(file);
  };

  const mutation = useMutation(
    async () => {
      // Upload only images that changed. Unchanged ones keep their stored file.
      const payload = { ...texts };
      if (cover) payload.coverPic = await uploadFile(cover);
      if (profile) payload.profilePic = await uploadFile(profile);
      return userApi.update(payload);
    },
    {
      onSuccess: (updated) => {
        updateCurrentUser(updated);
        queryClient.invalidateQueries(["user"]);
        queryClient.invalidateQueries(["posts"]);
        queryClient.invalidateQueries(["stories"]);
        setOpenUpdate(false);
      },
      onError: (err) => setError(getErrorMessage(err, "Update failed. Please try again.")),
    }
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");
    if (!texts.name.trim()) return setError("Name is required.");
    mutation.mutate();
  };

  return (
    <div className="update" role="dialog" aria-modal="true" aria-label="Edit profile">
      <div className="wrapper">
        <h1>Update Your Profile</h1>
        <form onSubmit={handleSubmit}>
          <div className="files">
            <label htmlFor="cover">
              <span>Cover Picture</span>
              <div className="imgContainer">
                <img src={coverPreview || coverUrl(currentUser.coverPic)} alt="" />
                <CloudUploadIcon className="icon" />
              </div>
            </label>
            <input type="file" id="cover" accept="image/*" style={{ display: "none" }} onChange={pickImage(setCover)} />
            <label htmlFor="profile">
              <span>Profile Picture</span>
              <div className="imgContainer">
                <img src={profilePreview || avatarUrl(currentUser.profilePic)} alt="" />
                <CloudUploadIcon className="icon" />
              </div>
            </label>
            <input type="file" id="profile" accept="image/*" style={{ display: "none" }} onChange={pickImage(setProfile)} />
          </div>
          <label htmlFor="upd-name">Name</label>
          <input id="upd-name" type="text" value={texts.name} name="name" maxLength={45} onChange={handleChange} />
          <label htmlFor="upd-email">Email</label>
          <input id="upd-email" type="email" value={texts.email} name="email" maxLength={100} onChange={handleChange} />
          <label htmlFor="upd-city">City</label>
          <input id="upd-city" type="text" name="city" value={texts.city} maxLength={45} onChange={handleChange} />
          <label htmlFor="upd-web">Website</label>
          <input id="upd-web" type="url" name="website" placeholder="https://" value={texts.website} maxLength={100} onChange={handleChange} />
          <label htmlFor="upd-bio">Bio ({texts.bio.length}/160)</label>
          <textarea id="upd-bio" name="bio" value={texts.bio} maxLength={160} rows={3} onChange={handleChange} />
          {error && <span className="form-error" role="alert">{error}</span>}
          <button type="submit" disabled={mutation.isLoading}>
            {mutation.isLoading ? "Saving…" : "Update"}
          </button>
        </form>
        <button type="button" className="close" onClick={() => setOpenUpdate(false)}>
          close
        </button>
      </div>
    </div>
  );
};

export default Update;
