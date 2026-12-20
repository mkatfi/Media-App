# API reference

Base URL: `http://<api-host>:8800/api`. All protected endpoints require the `accessToken` HttpOnly cookie set by `POST /auth/login`.
Errors always have the shape `{ "error": "message" }` with an HTTP status: 400 validation, 401 not logged in or expired session, 403 not allowed, 404 not found, 409 conflict, 413 too large, 415 unsupported file type, 429 rate limited, 500 server error.

## Auth
| Method | Path | Body / query | Response |
|---|---|---|---|
| POST | `/auth/register` | `username` (3–30, letters/digits/`._`), `email`, `password` (8–72, letter + digit), `name` | 201 `{message}` · 409 username taken · 429 rate limit (20/hour/IP) |
| POST | `/auth/login` | `username`, `password` | 200 user + sets cookie · 401 invalid credentials · 429 (10 attempts/15 min/IP) |
| POST | `/auth/logout` | – | 200, clears cookie |
| GET | `/auth/me` | – | 200 current user (never includes password) · 401 |

## Users
| Method | Path | Notes |
|---|---|---|
| GET | `/users/find/:id` | Public profile + `postsCount`, `followersCount`, `followingCount`, `isFollowing`. Email is never included. |
| PUT | `/users` | Partial update: `name`, `city`, `website` (http/https), `bio` (≤160), `email`, `coverPic`, `profilePic` (uploaded filename or `null`). |
| GET | `/users/search?q=` | Name or username match, max 8. |
| GET | `/users/suggestions` | Up to 5 users you do not follow. |

## Posts
| Method | Path | Notes |
|---|---|---|
| GET | `/posts` | Home feed (you + people you follow). Query: `limit` (1–50, default 10), `cursor`. Returns `{ items, nextCursor }`. |
| GET | `/posts?userId=&media=true` | One user's posts; `media=true` keeps only posts with images. |
| GET | `/posts/:id` | One post. 404 if missing. |
| POST | `/posts` | `desc` (≤500), `img` (uploaded filename). At least one required. 201. |
| PUT | `/posts/:id` | Author only. Changes `desc`. 403 if not author. |
| DELETE | `/posts/:id` | Author only. Removes the image file if nothing else uses it. |

Post objects include `likesCount`, `commentsCount`, `likedByMe`, `updatedAt` (null if never edited).

## Likes, comments, follows
| Method | Path | Notes |
|---|---|---|
| POST | `/likes` | `{postId}`. Idempotent. 404 if post missing. |
| DELETE | `/likes?postId=` | Idempotent. |
| GET | `/likes?postId=` | Array of user ids who liked. |
| GET | `/comments?postId=` | Oldest first, with author name and avatar. |
| POST | `/comments` | `{postId, desc}` (1–500). 404 if post missing. |
| DELETE | `/comments/:id` | Author only. |
| POST | `/relationships` | `{userId}`. Cannot follow yourself. Idempotent. 404 if user missing. |
| DELETE | `/relationships?userId=` | Unfollow. Idempotent. |
| GET | `/relationships?followedUserId=` | Array of follower ids. |

## Stories (visible 24 hours)
| Method | Path | Notes |
|---|---|---|
| GET | `/stories` | Your stories and people you follow, active only. `viewCount` is shown to the author only. |
| POST | `/stories` | `{img}` uploaded filename. |
| DELETE | `/stories/:id` | Author only. |
| POST | `/stories/:id/view` | Records a view. Authors are not counted. 404 if expired or not visible. |
| GET | `/stories/:id/viewers` | Author only. Viewers with `viewedAt`. |

Expired stories are removed by a background job every 10 minutes.

## Uploads
`POST /upload` (multipart field `file`, max 5 MB, JPEG/PNG/GIF/WebP only, detected from file content) → `201 { filename }`. Files are stored under random names and served read-only by Nginx at `/upload/<filename>`.

## Health
`GET /api/health` → `200 {status:"ok"}` or `503`.
