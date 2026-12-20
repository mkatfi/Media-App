import { avatarUrl } from "../../utils";
import "./navbar.scss";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import WbSunnyOutlinedIcon from "@mui/icons-material/WbSunnyOutlined";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import { Link, useNavigate } from "react-router-dom";
import { useState, useEffect, useContext } from "react";
import { useQuery } from "@tanstack/react-query";
import { userApi } from "../../api";
import { getErrorMessage } from "../../axios";
import { DarkModeContext } from "../../context/darkModeContext";
import { AuthContext } from "../../context/authContext";

const Navbar = () => {
  const { toggle, darkMode } = useContext(DarkModeContext);
  const { currentUser, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");

  // Wait 250 ms after typing stops before searching.
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(t);
  }, [query]);

  const { data: results = [], error, isFetching } = useQuery(
    ["userSearch", debounced],
    () => userApi.search(debounced),
    { enabled: debounced.length > 0, keepPreviousData: true }
  );

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const goTo = (id) => {
    setQuery("");
    setDebounced("");
    navigate("/profile/" + id);
  };

  const showDropdown = query.trim().length > 0;

  return (
    <header className="navbar">
      <div className="left">
        <Link to="/" className="brand">
          <span>lomasocial</span>
        </Link>
        <button type="button" className="icon-btn" aria-label="Go to home" onClick={() => navigate("/")}>
          <HomeOutlinedIcon />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
          onClick={toggle}
        >
          {darkMode ? <WbSunnyOutlinedIcon /> : <DarkModeOutlinedIcon />}
        </button>
        <div className="search" role="search">
          <SearchOutlinedIcon />
          <input
            type="search"
            placeholder="Search people..."
            aria-label="Search people"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {showDropdown && (
            <div className="search-results" role="listbox">
              {error ? (
                <div className="search-empty">{getErrorMessage(error, "Search failed")}</div>
              ) : results.length === 0 ? (
                <div className="search-empty">{isFetching ? "Searching…" : "No people found"}</div>
              ) : (
                results.map((u) => (
                  <button type="button" key={u.id} className="search-result" onClick={() => goTo(u.id)}>
                    <img src={avatarUrl(u.profilePic)} alt="" />
                    <span>{u.name}</span>
                    <small>@{u.username}</small>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      <div className="right">
        {currentUser && (
          <div className="user">
            <Link to={"/profile/" + currentUser.id} className="user-link">
              <img src={avatarUrl(currentUser.profilePic)} alt="" />
              <span>{currentUser.name}</span>
            </Link>
            <button className="logout-btn" onClick={handleLogout}>
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
};

export default Navbar;
