import { Link } from "react-router-dom";

const NotFound = () => (
  <div className="page-status">
    <h2>Page not found</h2>
    <p>
      The page you are looking for does not exist. <Link to="/">Go back to the feed</Link>.
    </p>
  </div>
);

export default NotFound;
