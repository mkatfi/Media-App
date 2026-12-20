import "./rightBar.scss";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { relationshipApi, userApi } from "../../api";
import { getErrorMessage } from "../../axios";
import { avatarUrl } from "../../utils";

const RightBar = () => {
  const queryClient = useQueryClient();
  const [dismissed, setDismissed] = useState([]);
  const [error, setError] = useState("");

  const { data, isLoading, isError, refetch } = useQuery(["suggestions"], userApi.suggestions);
  const suggestions = (data || []).filter((u) => !dismissed.includes(u.id));

  const followMutation = useMutation((userId) => relationshipApi.follow(userId), {
    onSuccess: () => {
      setError("");
      queryClient.invalidateQueries(["suggestions"]);
      queryClient.invalidateQueries(["posts"]);
      queryClient.invalidateQueries(["stories"]);
      queryClient.invalidateQueries(["user"]);
    },
    onError: (err) => setError(getErrorMessage(err, "Could not follow this user")),
  });

  return (
    <aside className="rightBar">
      <div className="container">
        <div className="item">
          <span>Suggestions For You</span>
          {isLoading && <p>Loading…</p>}
          {isError && (
            <p>
              Could not load suggestions.{" "}
              <button type="button" className="link-btn" onClick={() => refetch()}>
                Try again
              </button>
            </p>
          )}
          {!isLoading && !isError && suggestions.length === 0 && <p>No suggestions right now.</p>}
          {suggestions.map((u) => (
            <div className="user" key={u.id}>
              <Link to={"/profile/" + u.id} style={{ textDecoration: "none", color: "inherit" }}>
                <div className="userInfo">
                  <img src={avatarUrl(u.profilePic)} alt="" />
                  <span>{u.name}</span>
                </div>
              </Link>
              <div className="buttons">
                <button
                  type="button"
                  onClick={() => followMutation.mutate(u.id)}
                  disabled={followMutation.isLoading}
                >
                  follow
                </button>
                <button type="button" onClick={() => setDismissed((d) => [...d, u.id])}>
                  dismiss
                </button>
              </div>
            </div>
          ))}
          {error && <p className="form-error">{error}</p>}
        </div>
      </div>
    </aside>
  );
};

export default RightBar;
