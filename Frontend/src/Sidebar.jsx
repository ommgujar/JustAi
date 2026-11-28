import "./Sidebar.css";
import { useContext, useEffect, useState } from "react";
import { MyContext } from "./MyContext.jsx";
import { v1 as uuidv1 } from "uuid";
import { API_URL } from "./config.js";
import justaiLogo from "./assets/justai-logo.jpg";

function Sidebar() {
    const {
        allThreads,
        setAllThreads,
        currThreadId,
        setNewChat,
        setPrompt,
        setReply,
        setCurrThreadId,
        setPrevChats,
        token,
        logout
    } = useContext(MyContext);

    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState(null);

    const getAllThreads = async () => {
        if (!token) return;
        try {
            const response = await fetch(`${API_URL}/api/thread`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (response.status === 401) {
                logout();
                return;
            }
            const res = await response.json();
            if (Array.isArray(res)) {
                const filteredData = res.map(thread => ({
                    threadId: thread.threadId,
                    title: thread.title,
                    isShared: thread.isShared,
                    shareId: thread.shareId
                }));
                setAllThreads(filteredData);
            }
        } catch (err) {
            console.log(err);
        }
    };

    useEffect(() => {
        getAllThreads();
    }, [currThreadId, token]);

    useEffect(() => {
        const q = searchQuery.trim();
        if (!q) {
            setSearchResults(null);
            return;
        }

        // Instant client-side title filter
        const lower = q.toLowerCase();
        const clientMatches = allThreads.filter(t =>
            (t.title || "").toLowerCase().includes(lower)
        );
        setSearchResults(clientMatches);

        // Also query backend (matches message contents too)
        const timer = setTimeout(async () => {
            if (!token) return;
            try {
                const response = await fetch(
                    `${API_URL}/api/thread?q=${encodeURIComponent(q)}`,
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                if (!response.ok) return;
                const res = await response.json();
                if (Array.isArray(res)) {
                    const mapped = res.map(thread => ({
                        threadId: thread.threadId,
                        title: thread.title,
                        isShared: thread.isShared,
                        shareId: thread.shareId
                    }));
                    // If backend hasn't been restarted and returned all threads unfiltered, keep clientMatches
                    if (mapped.length === allThreads.length && clientMatches.length < allThreads.length) {
                        setSearchResults(clientMatches);
                    } else {
                        setSearchResults(mapped);
                    }
                }
            } catch (err) {
                console.log(err);
            }
        }, 250);

        return () => clearTimeout(timer);
    }, [searchQuery, allThreads, token]);

    const displayedThreads = searchQuery.trim() ? (searchResults ?? []) : allThreads;

    const createNewChat = () => {
        setNewChat(true);
        setPrompt("");
        setReply(null);
        setCurrThreadId(uuidv1());
        setPrevChats([]);
    };

    const changeThread = async (newThreadId) => {
        setCurrThreadId(newThreadId);

        try {
            const response = await fetch(`${API_URL}/api/thread/${newThreadId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (response.status === 401) {
                logout();
                return;
            }
            const res = await response.json();
            if (Array.isArray(res)) {
                setPrevChats(res);
                setNewChat(false);
                setReply(null);
            }
        } catch (err) {
            console.log(err);
        }
    };

    const deleteThread = async (threadId) => {
        try {
            const response = await fetch(`${API_URL}/api/thread/${threadId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` }
            });
            if (response.status === 401) {
                logout();
                return;
            }
            await response.json();

            setAllThreads(prev => prev.filter(thread => thread.threadId !== threadId));
            setSearchResults(prev => prev ? prev.filter(thread => thread.threadId !== threadId) : null);

            if (threadId === currThreadId) {
                createNewChat();
            }
        } catch (err) {
            console.log(err);
        }
    };

    return (
        <section className="sidebar">
            <button className="newChatBtn" onClick={createNewChat}>
                <img src={justaiLogo} alt="JustAi logo" className="logo"></img>
                <span><i className="fa-solid fa-pen-to-square"></i></span>
            </button>

            <div className="sidebarSearch">
                <i className="fa-solid fa-magnifying-glass searchIcon"></i>
                <input
                    type="text"
                    placeholder="Search chats..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                    <i
                        className="fa-solid fa-xmark clearSearch"
                        onClick={() => setSearchQuery("")}
                        title="Clear search"
                    ></i>
                )}
            </div>

            <ul className="history">
                {displayedThreads?.length === 0 && searchQuery.trim() ? (
                    <li className="noResults">No matching chats</li>
                ) : (
                    displayedThreads?.map((thread, idx) => (
                        <li key={thread.threadId || idx}
                            onClick={() => changeThread(thread.threadId)}
                            className={thread.threadId === currThreadId ? "highlighted" : ""}
                        >
                            <span className="threadTitle">{thread.title}</span>
                            <i className="fa-solid fa-trash"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    deleteThread(thread.threadId);
                                }}
                            ></i>
                        </li>
                    ))
                )}
            </ul>

            <div className="sign">
                <p>By Om Gujar &hearts;</p>
            </div>
        </section>
    );
}

export default Sidebar;
