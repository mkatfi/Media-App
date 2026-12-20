import axios from "axios";

export const API_URL = process.env.REACT_APP_API_URL || "http://localhost:8800";

// Requests carry the HttpOnly session cookie (withCredentials). The browser never exposes the token to JS.
export const makeRequest = axios.create({
  baseURL: API_URL + "/api/",
  withCredentials: true,
});

export const SESSION_EXPIRED_EVENT = "auth:session-expired";

// A 401 on a protected call means the session ended. Announce it once; the auth context routes to login.
makeRequest.interceptors.response.use(
  (res) => res,
  (err) => {
    const url = err.config?.url || "";
    if (err.response?.status === 401 && !url.startsWith("auth/")) {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }
    return Promise.reject(err);
  }
);

// Turns any failed request into a message that is safe to show the user.
export const getErrorMessage = (err, fallback = "Something went wrong. Please try again.") => {
  if (!err?.response) {
    return err?.code === "ERR_NETWORK"
      ? "Cannot reach the server. Check your connection and try again."
      : fallback;
  }
  const message = err.response.data?.error;
  return typeof message === "string" ? message : fallback;
};

// Uploads an image file and resolves to the stored filename.
export const uploadFile = async (file) => {
  const formData = new FormData();
  formData.append("file", file);
  const res = await makeRequest.post("upload", formData);
  return res.data.filename;
};
