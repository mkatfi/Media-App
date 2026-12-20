import { avatarUrl } from "../../utils";
import "./leftBar.scss";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import PersonOutlinedIcon from "@mui/icons-material/PersonOutlined";
import { AuthContext } from "../../context/authContext";
import { useContext } from "react";
import { Link, NavLink } from "react-router-dom";

// Only pages that exist are listed. Features still in development are not shown.
const LeftBar = () => {
  const { currentUser } = useContext(AuthContext);

  return (
    <aside className="leftBar">
      <div className="container">
        <nav className="menu" aria-label="Main">
          <Link to={"/profile/" + currentUser.id} className="user-link">
            <div className="user">
              <img src={avatarUrl(currentUser.profilePic)} alt="" />
              <span>{currentUser.name}</span>
            </div>
          </Link>
          <NavLink to="/" end className="item">
            <HomeOutlinedIcon />
            <span>Home</span>
          </NavLink>
          <NavLink to={"/profile/" + currentUser.id} className="item">
            <PersonOutlinedIcon />
            <span>My profile</span>
          </NavLink>
        </nav>
      </div>
    </aside>
  );
};

export default LeftBar;
