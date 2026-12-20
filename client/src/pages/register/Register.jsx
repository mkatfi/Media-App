import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./register.scss";
import { authApi } from "../../api";
import { getErrorMessage } from "../../axios";

// Mirrors the server rules in server/lib/validation.js so most mistakes are caught before a request.
const validate = ({ username, email, password, name }) => {
  if (!/^[A-Za-z0-9_.]{3,30}$/.test(username.trim()))
    return "Username must be 3–30 characters: letters, numbers, dots or underscores";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "Please enter a valid email address";
  if (password.length < 8 || password.length > 72) return "Password must be between 8 and 72 characters";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password))
    return "Password must include at least one letter and one number";
  if (!name.trim() || name.trim().length > 45) return "Name is required (max 45 characters)";
  return "";
};

const Register = () => {
  const [inputs, setInputs] = useState({ username: "", email: "", password: "", name: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setInputs((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const problem = validate(inputs);
    if (problem) return setError(problem);
    setError("");
    setSubmitting(true);
    try {
      await authApi.register({
        ...inputs,
        username: inputs.username.trim(),
        email: inputs.email.trim(),
        name: inputs.name.trim(),
      });
      navigate("/login", { replace: true, state: { registered: true } });
    } catch (err) {
      setError(getErrorMessage(err, "Could not create your account. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="register">
      <div className="card">
        <div className="left">
          <h1>Lama Social.</h1>
          <p>Join the community and start sharing.</p>
          <span>Do you have an account?</span>
          <Link to="/login">
            <button type="button">Login</button>
          </Link>
        </div>
        <div className="right">
          <h1>Register</h1>
          <form onSubmit={handleSubmit} noValidate>
            <label htmlFor="reg-username">Username</label>
            <input id="reg-username" type="text" placeholder="Username" name="username" autoComplete="username" value={inputs.username} onChange={handleChange} />
            <label htmlFor="reg-email">Email</label>
            <input id="reg-email" type="email" placeholder="Email" name="email" autoComplete="email" value={inputs.email} onChange={handleChange} />
            <label htmlFor="reg-password">Password</label>
            <input id="reg-password" type="password" placeholder="Password (8+ characters, letters and numbers)" name="password" autoComplete="new-password" value={inputs.password} onChange={handleChange} />
            <label htmlFor="reg-name">Display name</label>
            <input id="reg-name" type="text" placeholder="Name" name="name" autoComplete="name" value={inputs.name} onChange={handleChange} />
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" disabled={submitting}>
              {submitting ? "Creating account…" : "Register"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Register;
