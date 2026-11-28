import './App.css';
import Sidebar from "./Sidebar.jsx";
import ChatWindow from "./ChatWindow.jsx";
import AuthPage from "./AuthPage.jsx";
import SharedChat from "./SharedChat.jsx";
import { MyContext } from "./MyContext.jsx";
import { useState, useEffect, useCallback } from 'react';
import { v1 as uuidv1 } from "uuid";
import { API_URL } from "./config.js";

function getShareIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const queryShare = params.get("share");
  if (queryShare) return queryShare;
  const match = window.location.pathname.match(/^\/share\/([^/]+)$/);
  return match ? match[1] : null;
}

function App() {
  const shareId = getShareIdFromUrl();

  const [prompt, setPrompt] = useState("");
  const [reply, setReply] = useState(null);
  const [currThreadId, setCurrThreadId] = useState(uuidv1());
  const [prevChats, setPrevChats] = useState([]);
  const [newChat, setNewChat] = useState(true);
  const [allThreads, setAllThreads] = useState([]);

  const [token, setToken] = useState(() => localStorage.getItem("justai_token") || "");
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem("justai_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const logout = useCallback(() => {
    localStorage.removeItem("justai_token");
    localStorage.removeItem("justai_user");
    setToken("");
    setUser(null);
    setAllThreads([]);
    setPrevChats([]);
    setReply(null);
    setNewChat(true);
    setCurrThreadId(uuidv1());
  }, []);

  const handleAuthSuccess = useCallback((accessToken, userData) => {
    localStorage.setItem("justai_token", accessToken);
    localStorage.setItem("justai_user", JSON.stringify(userData));
    setToken(accessToken);
    setUser(userData);
  }, []);

  useEffect(() => {
    if (!token || shareId) return;
    fetch(`${API_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (!res.ok) {
          logout();
          return;
        }
        const data = await res.json();
        if (data?.user) {
          setUser(data.user);
          localStorage.setItem("justai_user", JSON.stringify(data.user));
        }
      })
      .catch(() => {});
  }, [token, logout, shareId]);

  if (shareId) {
    return <SharedChat shareId={shareId} />;
  }

  const providerValues = {
    prompt, setPrompt,
    reply, setReply,
    currThreadId, setCurrThreadId,
    newChat, setNewChat,
    prevChats, setPrevChats,
    allThreads, setAllThreads,
    token,
    user,
    logout
  };

  if (!token || !user) {
    return <AuthPage onAuthSuccess={handleAuthSuccess} />;
  }

  return (
    <div className='app'>
      <MyContext.Provider value={providerValues}>
        <Sidebar />
        <ChatWindow />
      </MyContext.Provider>
    </div>
  );
}

export default App;
