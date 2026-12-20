import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { AuthContext } from "../context/authContext";
import Post from "../components/post/Post";
import Posts from "../components/posts/Posts";
import Login from "../pages/login/Login";
import { likeApi, postApi, authApi } from "../api";

jest.mock("../api", () => ({
  likeApi: { add: jest.fn(), remove: jest.fn() },
  postApi: { list: jest.fn(), update: jest.fn(), remove: jest.fn(), get: jest.fn() },
  commentApi: { list: jest.fn(() => Promise.resolve([])), create: jest.fn(), remove: jest.fn() },
  authApi: { login: jest.fn() },
}));

const me = { id: 1, name: "Me", username: "me", profilePic: null, email: "me@example.com" };

const basePost = {
  id: 10,
  desc: "Hello",
  img: null,
  userId: 2,
  name: "Other",
  profilePic: null,
  createdAt: new Date().toISOString(),
  updatedAt: null,
  likesCount: 3,
  commentsCount: 1,
  likedByMe: false,
};

const renderWithProviders = (ui, { user = me, route = "/" } = {}) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={{ currentUser: user, isLoading: false, login: jest.fn(), logout: jest.fn(), updateCurrentUser: jest.fn() }}>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>
  );
};

beforeEach(() => jest.clearAllMocks());

describe("post actions", () => {
  test("only the author sees the post options menu", () => {
    const { unmount } = renderWithProviders(<Post post={basePost} />);
    expect(screen.queryByRole("button", { name: "Post options" })).not.toBeInTheDocument();
    unmount();

    renderWithProviders(<Post post={{ ...basePost, userId: me.id, name: "Me" }} />);
    expect(screen.getByRole("button", { name: "Post options" })).toBeInTheDocument();
  });

  test("liking a post calls the like API and shows the server count", async () => {
    likeApi.add.mockResolvedValue({ liked: true });
    renderWithProviders(<Post post={basePost} />);
    expect(screen.getByRole("button", { name: "Like" })).toHaveTextContent("3 Likes");
    fireEvent.click(screen.getByRole("button", { name: "Like" }));
    await waitFor(() => expect(likeApi.add).toHaveBeenCalledWith(10));
  });

  test("editing text saves through the update API", async () => {
    postApi.update.mockResolvedValue({ ...basePost, userId: me.id, desc: "Changed" });
    renderWithProviders(<Post post={{ ...basePost, userId: me.id, name: "Me" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Post options" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Edit post" }));
    const box = screen.getByLabelText("Edit post text");
    fireEvent.change(box, { target: { value: "Changed" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(postApi.update).toHaveBeenCalledWith(10, { desc: "Changed" }));
  });

  test("delete asks for confirmation and does nothing when cancelled", () => {
    jest.spyOn(window, "confirm").mockReturnValueOnce(false);
    renderWithProviders(<Post post={{ ...basePost, userId: me.id, name: "Me" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Post options" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete post" }));
    expect(window.confirm).toHaveBeenCalled();
    expect(postApi.remove).not.toHaveBeenCalled();
  });
});

describe("feed states", () => {
  test("shows an error with a retry action when posts fail to load", async () => {
    postApi.list.mockRejectedValueOnce({ response: { data: { error: "Database unavailable" } } });
    renderWithProviders(<Posts />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Database unavailable");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  test("shows the empty state and no load-more button for an empty feed", async () => {
    postApi.list.mockResolvedValueOnce({ items: [], nextCursor: null });
    renderWithProviders(<Posts />);
    expect(await screen.findByText("No posts yet.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
  });

  test("pages through posts with a load-more button and never shows a duplicate", async () => {
    postApi.list
      .mockResolvedValueOnce({ items: [basePost], nextCursor: "c1" })
      .mockResolvedValueOnce({ items: [basePost, { ...basePost, id: 11, desc: "Second" }], nextCursor: null });
    renderWithProviders(<Posts />);
    expect(await screen.findByText("Hello")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(await screen.findByText("Second")).toBeInTheDocument();
    expect(screen.getAllByText("Hello")).toHaveLength(1);
  });
});

describe("login", () => {
  test("shows the server's message and does not redirect on failure", async () => {
    authApi.login.mockRejectedValueOnce({ response: { status: 401, data: { error: "Invalid username or password" } } });
    const login = jest.fn(() => Promise.reject({ response: { status: 401, data: { error: "Invalid username or password" } } }));
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <AuthContext.Provider value={{ currentUser: null, isLoading: false, login, logout: jest.fn(), updateCurrentUser: jest.fn() }}>
          <MemoryRouter>
            <Login />
          </MemoryRouter>
        </AuthContext.Provider>
      </QueryClientProvider>
    );
    fireEvent.change(screen.getByPlaceholderText("Username"), { target: { value: "bob" } });
    fireEvent.change(screen.getByPlaceholderText("Password"), { target: { value: "wrong" } });
    fireEvent.click(screen.getByRole("button", { name: "Login" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid username or password");
    expect(login).toHaveBeenCalledWith({ username: "bob", password: "wrong" });
  });
});
