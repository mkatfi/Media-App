import { avatarUrl, coverUrl } from "../../utils";
import "./profile.scss";
import PlaceIcon from "@mui/icons-material/Place";
import LanguageIcon from "@mui/icons-material/Language";
import Posts from "../../components/posts/Posts";
import Update from "../../components/update/Update";
import StatusMessage from "../../components/common/StatusMessage";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { useContext, useState } from "react";
import { AuthContext } from "../../context/authContext";
import { userApi, relationshipApi } from "../../api";
import { getErrorMessage } from "../../axios";

const Profile = () => {
  const { id } = useParams();
  const userId = Number(id);
  const validId = Number.isInteger(userId) && userId > 0;
  const { currentUser } = useContext(AuthContext);
  const queryClient = useQueryClient();
  const [openUpdate, setOpenUpdate] = useState(false);
  const [tab, setTab] = useState("posts");
  const [actionError, setActionError] = useState("");

  const { isLoading, isError, error, refetch, data: profile } = useQuery(
    ["user", userId],
    () => userApi.find(userId),
    { enabled: validId, retry: false }
  );

  const followMutation = useMutation(
    () => (profile.isFollowing ? relationshipApi.unfollow(userId) : relationshipApi.follow(userId)),
    {
      onSuccess: () => {
        setActionError("");
        queryClient.invalidateQueries(["user", userId]);
        queryClient.invalidateQueries(["suggestions"]);
        queryClient.invalidateQueries(["posts"]);
        queryClient.invalidateQueries(["stories"]);
      },
      onError: (err) => setActionError(getErrorMessage(err, "Could not update follow status")),
    }
  );

  if (!validId) return <StatusMessage tone="error">This profile link is not valid.</StatusMessage>;
  if (isLoading) return <StatusMessage>Loading profile…</StatusMessage>;
  if (isError) {
    if (error?.response?.status === 404) return <StatusMessage tone="error">User not found.</StatusMessage>;
    return (
      <StatusMessage tone="error" action="Try again" onAction={() => refetch()}>
        {getErrorMessage(error, "Could not load this profile.")}
      </StatusMessage>
    );
  }

  const isOwn = userId === currentUser.id;

  return (
    <div className="profile">
      <div className="images">
        <img src={coverUrl(profile.coverPic)} alt="" className="cover" />
        <img src={avatarUrl(profile.profilePic)} alt="" className="profilePic" />
      </div>
      <div className="profileContainer">
        <div className="uInfo">
          <div className="left">
            <div className="stat">
              <strong>{profile.postsCount}</strong>
              <span>Posts</span>
            </div>
            <div className="stat">
              <strong>{profile.followersCount}</strong>
              <span>Followers</span>
            </div>
            <div className="stat">
              <strong>{profile.followingCount}</strong>
              <span>Following</span>
            </div>
          </div>
          <div className="center">
            <span>{profile.name}</span>
            <small className="username">@{profile.username}</small>
            {profile.bio && <p className="bio">{profile.bio}</p>}
            <div className="info">
              {profile.city && (
                <div className="item">
                  <PlaceIcon />
                  <span>{profile.city}</span>
                </div>
              )}
              {profile.website && (
                <div className="item">
                  <LanguageIcon />
                  <a href={profile.website} target="_blank" rel="noopener noreferrer">
                    {profile.website}
                  </a>
                </div>
              )}
            </div>
            {isOwn ? (
              <button type="button" onClick={() => setOpenUpdate(true)}>
                Edit profile
              </button>
            ) : (
              <button type="button" onClick={() => followMutation.mutate()} disabled={followMutation.isLoading}>
                {profile.isFollowing ? "Following" : "Follow"}
              </button>
            )}
            {actionError && <p className="form-error" role="alert">{actionError}</p>}
          </div>
          <div className="right" />
        </div>

        <div className="profile-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "posts"} className={tab === "posts" ? "active" : ""} onClick={() => setTab("posts")}>
            Posts
          </button>
          <button type="button" role="tab" aria-selected={tab === "media"} className={tab === "media" ? "active" : ""} onClick={() => setTab("media")}>
            Media
          </button>
        </div>

        {tab === "posts" ? (
          <Posts userId={userId} emptyText={isOwn ? "You have not posted yet." : "No posts yet."} />
        ) : (
          <Posts userId={userId} media emptyText="No photos or images yet." />
        )}
      </div>
      {openUpdate && <Update setOpenUpdate={setOpenUpdate} />}
    </div>
  );
};

export default Profile;
