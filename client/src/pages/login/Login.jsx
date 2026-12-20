import { useContext, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AuthContext } from "../../context/authContext";
import { getErrorMessage } from "../../axios";
import "./login.scss";

const Login = () => {
  const [inputs, setInputs] = useState({ username: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useContext(AuthContext);
  const registered = location.state?.registered;

  const handleChange = (e) => {
    setInputs((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!inputs.username.trim() || !inputs.password) {
      setError("Enter your username and password.");
      return;
    }
    setSubmitting(true);
    try {
      await login({ username: inputs.username.trim(), password: inputs.password });
      navigate(location.state?.from || "/", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Could not log in. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login">
      <div className="card">
        <div className="left">
          <h1>Hello World.</h1>
          <p>Share moments with the people you care about.</p>
          <span>Don't you have an account?</span>
          <Link to="/register">
            <button type="button">Register</button>
          </Link>
        </div>
        <div className="right">
          <h1>Login</h1>
          <form onSubmit={handleSubmit} noValidate>
            {registered && <p className="form-success">Account created. You can log in now.</p>}
            <label htmlFor="login-username">Username</label>
            <input
              id="login-username"
              type="text"
              placeholder="Username"
              name="username"
              autoComplete="username"
              value={inputs.username}
              onChange={handleChange}
            />
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              placeholder="Password"
              name="password"
              autoComplete="current-password"
              value={inputs.password}
              onChange={handleChange}
            />
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" disabled={submitting}>
              {submitting ? "Logging in…" : "Login"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Login;
