// Image helpers: uploaded files live in /upload/<filename>.
export const imageUrl = (name) => (name ? "/upload/" + name : undefined);
export const avatarUrl = (name) => (name ? "/upload/" + name : "/default-avatar.svg");
export const coverUrl = (name) => (name ? "/upload/" + name : "/default-cover.svg");
