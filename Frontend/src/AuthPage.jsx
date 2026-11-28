import { useState, useEffect, useRef } from "react";
import "./AuthPage.css";
import { API_URL } from "./config.js";

const API_BASE = `${API_URL}/api/auth`;

function AuthPage({ onAuthSuccess }) {
  const [isSignup, setIsSignup] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [googleClientId, setGoogleClientId] = useState(
    import.meta.env.VITE_GOOGLE_CLIENT_ID || ""
  );
  const googleBtnRef = useRef(null);

  useEffect(() => {
    if (googleClientId) return;
    fetch(`${API_BASE}/google-config`)
      .then((res) => res.json())
      .then((data) => {
        if (data?.clientId) setGoogleClientId(data.clientId);
      })
      .catch(() => {});
  }, [googleClientId]);

  useEffect(() => {
    if (!googleClientId || !googleBtnRef.current) return;

    let cancelled = false;
    const initGoogle = () => {
      if (cancelled || !window.google?.accounts?.id || !googleBtnRef.current) return;

      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          setError("");
          setLoading(true);
          try {
            const res = await fetch(`${API_BASE}/google`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ credential: response.credential }),
            });
            const data = await res.json();
            if (!res.ok) {
              setError(data.error || "Google sign-in failed.");
            } else {
              onAuthSuccess(data.accessToken, data.user);
            }
          } catch {
            setError("Cannot connect to backend server.");
          } finally {
            setLoading(false);
          }
        },
      });

      googleBtnRef.current.innerHTML = "";
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: "filled_black",
        size: "large",
        width: 334,
        text: isSignup ? "signup_with" : "signin_with",
      });
    };

    if (window.google?.accounts?.id) {
      initGoogle();
    } else {
      const timer = setInterval(() => {
        if (window.google?.accounts?.id) {
          clearInterval(timer);
          initGoogle();
        }
      }, 200);
      return () => {
        cancelled = true;
        clearInterval(timer);
      };
    }

    return () => {
      cancelled = true;
    };
  }, [googleClientId, isSignup, onAuthSuccess]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const endpoint = isSignup ? `${API_BASE}/signup` : `${API_BASE}/login`;
    const payload = isSignup ? { name, email, password } : { email, password };

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Authentication failed.");
      } else {
        onAuthSuccess(data.accessToken, data.user);
      }
    } catch {
      setError("Cannot connect to backend server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="authContainer">
      <div className="authCard">
        <h1 className="authTitle">{isSignup ? "Create an account" : "Welcome back"}</h1>
        <p className="authSubtitle">
          {isSignup ? "Sign up to start chatting with JustAi" : "Log in to access your JustAi chats"}
        </p>

        <form className="authForm" onSubmit={handleSubmit}>
          {isSignup && (
            <input
              className="authInput"
              type="text"
              placeholder="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          )}
          <input
            className="authInput"
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            className="authInput"
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
            required
          />
          <button className="authSubmitBtn" type="submit" disabled={loading}>
            {loading ? "Please wait..." : isSignup ? "Sign up" : "Log in"}
          </button>
        </form>

        <div className="authDivider">OR</div>

        <div className="googleBtnWrapper">
          {googleClientId ? (
            <div ref={googleBtnRef}></div>
          ) : (
            <button
              type="button"
              className="googleFallbackBtn"
              onClick={() =>
                setError(
                  "Google Sign-In requires GOOGLE_CLIENT_ID in Backend/.env (and/or VITE_GOOGLE_CLIENT_ID in Frontend/.env)."
                )
              }
            >
              <i className="fa-brands fa-google"></i>
              Continue with Google
            </button>
          )}
        </div>

        {error && <div className="authError">{error}</div>}

        <div className="authSwitch">
          {isSignup ? "Already have an account?" : "Don't have an account?"}
          <button
            type="button"
            onClick={() => {
              setIsSignup((prev) => !prev);
              setError("");
            }}
          >
            {isSignup ? "Log in" : "Sign up"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default AuthPage;
