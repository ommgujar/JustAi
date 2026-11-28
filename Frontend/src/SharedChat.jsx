import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import "highlight.js/styles/github-dark.css";
import "./Chat.css";
import CodeBlock from "./CodeBlock.jsx";
import { API_URL } from "./config.js";

function SharedChat({ shareId }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/api/share/${encodeURIComponent(shareId)}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) {
          setError(json.error || "Shared chat not found.");
        } else {
          setData(json);
        }
      })
      .catch(() => setError("Cannot connect to backend server."))
      .finally(() => setLoading(false));
  }, [shareId]);

  return (
    <div style={{ minHeight: "100vh", width: "100%", backgroundColor: "#212121", display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ width: "100%", maxWidth: "760px", padding: "1.25rem 1.5rem", display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
        <div>
          <span style={{ fontSize: "0.78rem", color: "#339cff", fontWeight: 600 }}>SHARED JUSTAI CHAT</span>
          <h2 style={{ margin: "0.2rem 0 0", fontSize: "1.2rem" }}>{data?.title || "Shared Conversation"}</h2>
        </div>
        <a
          href="/"
          style={{
            padding: "0.5rem 0.9rem",
            borderRadius: "8px",
            backgroundColor: "#339cff",
            color: "#fff",
            textDecoration: "none",
            fontSize: "0.85rem",
            fontWeight: 600,
          }}
        >
          Open JustAi
        </a>
      </div>

      <div style={{ width: "100%", maxWidth: "760px", padding: "1.5rem", flex: 1 }}>
        {loading && <p style={{ color: "#aaa" }}>Loading shared chat...</p>}
        {error && <p style={{ color: "#fca5a5" }}>{error}</p>}
        {data?.messages?.map((chat, idx) => (
          <div className={chat.role === "user" ? "userDiv" : "gptDiv"} key={idx}>
            {chat.role === "user" ? (
              <p className="userMessage">{chat.content}</p>
            ) : (
              <ReactMarkdown rehypePlugins={[rehypeHighlight]} components={{ pre: CodeBlock }}>{chat.content}</ReactMarkdown>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default SharedChat;
