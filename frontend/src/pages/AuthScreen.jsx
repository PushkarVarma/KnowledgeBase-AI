import { useEffect, useState } from "react";
import { getApiHealth, loginUser, registerUser } from "../api/apiClient.js";
import { Button, Icon } from "../components/common/UiComponents.jsx";

function AuthScreen({ onAuthenticated, initialError = "" }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);
  const [health, setHealth] = useState("checking");

  useEffect(() => {
    let active = true;
    getApiHealth().then(() => active && setHealth("online")).catch(() => active && setHealth("offline"));
    return () => { active = false; };
  }, []);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = mode === "login"
        ? await loginUser({ email: email.trim(), password })
        : await registerUser({ name: name.trim(), email: email.trim(), password });
      onAuthenticated(payload.data.user);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="auth-layout">
    <aside className="auth-aside">
      <div className="brand brand-light"><span className="brand-mark">K</span><span>KnowledgeBase<span className="brand-ai"> AI</span></span></div>
      <div className="auth-aside-copy">
        <p className="eyebrow eyebrow-light">DOCUMENT INTELLIGENCE</p>
        <h1>Your documents.<br />One clear answer.</h1>
        <p>Bring your files together, ask precise questions, and keep the answers grounded in your own knowledge.</p>
      </div>
      <div className="auth-aside-bottom"><span className="auth-status-dot" /> Private workspace <span className="auth-separator">/</span> Built around your documents</div>
    </aside>
    <main className="auth-main">
      <div className="auth-main-inner">
        <div className="auth-mobile-brand brand"><span className="brand-mark">K</span><span>KnowledgeBase<span className="brand-ai"> AI</span></span></div>
        <div className="auth-heading"><p className="eyebrow">YOUR PRIVATE WORKSPACE</p><h2>{mode === "login" ? "Welcome back" : "Create your account"}</h2><p>{mode === "login" ? "Sign in to continue to your knowledge workspace." : "Start building a searchable home for your documents."}</p></div>
        <form className="auth-form" onSubmit={submit}>
          {mode === "register" && <label className="field"><span>Full name</span><input value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" minLength={2} maxLength={80} autoComplete="name" required /></label>}
          <label className="field"><span>Email address</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" required /></label>
          <label className="field"><span>Password</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} required /></label>
          {error && <div className="inline-alert"><Icon name="alert" size={16} /><span>{error}</span></div>}
          <Button type="submit" className="auth-submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}<Icon name="arrow" size={16} /></Button>
        </form>
        <p className="auth-switch">{mode === "login" ? "New to KnowledgeBase AI?" : "Already have an account?"}<button onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>{mode === "login" ? "Create an account" : "Sign in"}</button></p>
        <div className="auth-footer"><span className={`api-pulse ${health}`} />{health === "online" ? "API connection available" : health === "offline" ? "API unavailable — check the backend" : "Checking API connection"}<span>·</span> Your documents stay in your workspace</div>
      </div>
    </main>
  </div>;
}

export default AuthScreen;
