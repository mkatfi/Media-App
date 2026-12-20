// All server calls live here. Components use these functions with React Query.
import { makeRequest } from "../axios";

const get = (url, params) => makeRequest.get(url, { params }).then((r) => r.data);
const send = (method, url, data) => makeRequest.request({ method, url, data }).then((r) => r.data);

export const authApi = {
  me: () => get("auth/me"),
  login: (credentials) => send("post", "auth/login", credentials),
  register: (values) => send("post", "auth/register", values),
  logout: () => send("post", "auth/logout"),
};

export const userApi = {
  find: (id) => get(`users/find/${id}`),
  update: (values) => send("put", "users", values),
  suggestions: () => get("users/suggestions"),
  search: (q) => get("users/search", { q }),
};

export const postApi = {
  // Feed when userId is omitted, otherwise one user's posts (media=true for the Media tab).
  list: ({ userId, cursor, limit = 10, media } = {}) =>
    get("posts", {
      ...(userId !== undefined && { userId }),
      ...(cursor && { cursor }),
      ...(media && { media: "true" }),
      limit,
    }),
  get: (id) => get(`posts/${id}`),
  create: (values) => send("post", "posts", values),
  update: (id, values) => send("put", `posts/${id}`, values),
  remove: (id) => send("delete", `posts/${id}`),
};

export const likeApi = {
  add: (postId) => send("post", "likes", { postId }),
  remove: (postId) => makeRequest.delete("likes", { params: { postId } }).then((r) => r.data),
};

export const commentApi = {
  list: (postId) => get("comments", { postId }),
  create: ({ postId, desc }) => send("post", "comments", { postId, desc }),
  remove: (id) => send("delete", `comments/${id}`),
};

export const relationshipApi = {
  follow: (userId) => send("post", "relationships", { userId }),
  unfollow: (userId) => makeRequest.delete("relationships", { params: { userId } }).then((r) => r.data),
};

export const storyApi = {
  list: () => get("stories"),
  create: (img) => send("post", "stories", { img }),
  remove: (id) => send("delete", `stories/${id}`),
  view: (id) => send("post", `stories/${id}/view`),
  viewers: (id) => get(`stories/${id}/viewers`),
};
