import { useContext } from "react";
import {
  createBrowserRouter,
  RouterProvider,
  Outlet,
  Navigate,
  useLocation,
} from "react-router-dom";
import Login from "./pages/login/Login";
import Register from "./pages/register/Register";
import Home from "./pages/home/Home";
import Profile from "./pages/profile/Profile";
import PostPage from "./pages/post/PostPage";
import NotFound from "./pages/notFound/NotFound";
import Navbar from "./components/navbar/Navbar";
import LeftBar from "./components/leftBar/LeftBar";
import RightBar from "./components/rightBar/RightBar";
import StatusMessage from "./components/common/StatusMessage";
import { AuthContext } from "./context/authContext";
import { DarkModeContext } from "./context/darkModeContext";
import "./style.scss";

// Pages that need a logged-in user. Waits for the session check before deciding.
const RequireAuth = ({ children }) => {
  const { currentUser, isLoading } = useContext(AuthContext);
  const location = useLocation();
  if (isLoading) return <StatusMessage>Loading…</StatusMessage>;
  if (!currentUser) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
};

// Login and register are for guests only.
const GuestOnly = ({ children }) => {
  const { currentUser, isLoading } = useContext(AuthContext);
  if (isLoading) return <StatusMessage>Loading…</StatusMessage>;
  if (currentUser) return <Navigate to="/" replace />;
  return children;
};

const Layout = () => {
  const { darkMode } = useContext(DarkModeContext);
  return (
    <div className={`theme-${darkMode ? "dark" : "light"}`}>
      <Navbar />
      <div style={{ display: "flex" }}>
        <LeftBar />
        <div className="app-main" style={{ flex: 6, minWidth: 0 }}>
          <Outlet />
        </div>
        <RightBar />
      </div>
    </div>
  );
};

// Built once at module load. Route components read auth state from context.
const router = createBrowserRouter([
  {
    path: "/",
    element: (
      <RequireAuth>
        <Layout />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <Home /> },
      { path: "profile/:id", element: <Profile /> },
      { path: "post/:id", element: <PostPage /> },
      { path: "*", element: <NotFound /> },
    ],
  },
  { path: "/login", element: <GuestOnly><Login /></GuestOnly> },
  { path: "/register", element: <GuestOnly><Register /></GuestOnly> },
]);

function App() {
  return <RouterProvider router={router} />;
}

export default App;
