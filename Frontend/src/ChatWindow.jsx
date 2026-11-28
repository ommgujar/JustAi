import "./ChatWindow.css";
import Chat from "./Chat.jsx";
import { MyContext } from "./MyContext.jsx";
import { useContext, useState, useRef } from "react";
import { ScaleLoader } from "react-spinners";

function ChatWindow() {
  const {
    prompt,
    setPrompt,
    setReply,
    currThreadId,
    prevChats,
    setPrevChats,
    setNewChat,
    allThreads,
    setAllThreads,
    token,
    user,
    logout,
  } = useContext(MyContext);

  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [abortController, setAbortController] = useState(null);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [shareModal, setShareModal] = useState(null); // { url, copied }
  const [shareLoading, setShareLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  // Abort the current request
  const handleStop = () => {
    if (abortController) abortController.abort();
    setLoading(false);
    setAbortController(null);
  };

  // Send the user's prompt to the backend
  const getReply = async () => {
    const currentPrompt = prompt.trim();
    if (!currentPrompt || loading) return;

    setLoading(true);
    const controller = new AbortController();
    setAbortController(controller);
    setNewChat(false);
    setPrompt("");
    setReply(null);

    setPrevChats((prev) => [...prev, { role: "user", content: currentPrompt }]);

    const options = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      signal: controller.signal,
      body: JSON.stringify({ message: currentPrompt, threadId: currThreadId }),
    };

    try {
      const response = await fetch("http://localhost:8080/api/chat", options);
      if (response.status === 401) {
        logout();
        return;
      }
      const res = await response.json();

      if (!response.ok || !res.reply) {
        const errMsg = res.error || "Failed to get response from server.";
        setPrevChats((prev) => [...prev, { role: "assistant", content: errMsg }]);
        setReply(errMsg);
      } else {
        setPrevChats((prev) => [...prev, { role: "assistant", content: res.reply }]);
        setReply(res.reply);
        setAllThreads((prev) => {
          const existing = prev.find((t) => t.threadId === currThreadId);
          if (existing) {
            return [existing, ...prev.filter((t) => t.threadId !== currThreadId)];
          }
          return [{ threadId: currThreadId, title: currentPrompt }, ...prev];
        });
      }
    } catch (err) {
      if (err.name === "AbortError") {
        setPrevChats((prev) => [
          ...prev,
          { role: "assistant", content: "_Response stopped by user._" },
        ]);
      } else {
        console.log(err);
        const errMsg =
          "Cannot connect to backend server (http://localhost:8080). Make sure the backend is running.";
        setPrevChats((prev) => [...prev, { role: "assistant", content: errMsg }]);
        setReply(errMsg);
      }
    }

    setLoading(false);
    setAbortController(null);
  };

  const getCurrentTitle = () => {
    const found = allThreads?.find((t) => t.threadId === currThreadId);
    return found?.title || prevChats?.[0]?.content || "JustAi Chat";
  };

  const handleExportMarkdown = () => {
    setExportMenuOpen(false);
    if (!prevChats?.length) return;

    const title = getCurrentTitle();
    const lines = [`# ${title}\n`, `_Exported from JustAi_\n\n---\n`];
    prevChats.forEach((msg) => {
      const speaker = msg.role === "user" ? "You" : "JustAi";
      lines.push(`### ${speaker}\n\n${msg.content}\n\n---\n`);
    });

    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const safeName = title.slice(0, 40).replace(/[^a-z0-9-_]+/gi, "_") || "justai_chat";
    a.download = `${safeName}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPDF = () => {
    setExportMenuOpen(false);
    window.print();
  };

  const handleShare = async () => {
    if (shareLoading || !prevChats?.length) return;
    setShareLoading(true);
    try {
      const res = await fetch(`http://localhost:8080/api/thread/${currThreadId}/share`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        logout();
        return;
      }
      const data = await res.json();
      if (res.ok && data.shareId) {
        const shareUrl = `${window.location.origin}/?share=${data.shareId}`;
        try {
          await navigator.clipboard.writeText(shareUrl);
          setShareModal({ url: shareUrl, copied: true });
        } catch {
          setShareModal({ url: shareUrl, copied: false });
        }
      }
    } catch (err) {
      console.log(err);
    } finally {
      setShareLoading(false);
    }
  };

  const handleRevokeShare = async () => {
    try {
      await fetch(`http://localhost:8080/api/thread/${currThreadId}/share`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      setShareModal(null);
    } catch (err) {
      console.log(err);
    }
  };

  const handleProfileClick = () => {
    setIsOpen(!isOpen);
    setExportMenuOpen(false);
  };

  const handleToggleRecording = async () => {
    setVoiceError("");
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError("Audio recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        if (audioBlob.size === 0) return;

        setTranscribing(true);
        try {
          const formData = new FormData();
          formData.append("audio", audioBlob, "recording.webm");

          const res = await fetch("http://localhost:8080/api/voice/transcribe", {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            body: formData,
          });
          if (res.status === 401) {
            logout();
            return;
          }
          const data = await res.json();
          if (!res.ok) {
            setVoiceError(data.error || "Failed to transcribe audio.");
          } else if (data.text) {
            setPrompt((prev) => (prev.trim() ? `${prev.trim()} ${data.text}` : data.text));
          }
        } catch {
          setVoiceError("Voice transcription failed. Is the backend running?");
        } finally {
          setTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setVoiceError("Microphone permission denied.");
    }
  };

  return (
    <div className="chatWindow">
      <div className="navbar">
        <span>
          JustAi <i className="fa-solid fa-chevron-down"></i>
        </span>

        <div className="navRight">
          {prevChats?.length > 0 && (
            <div className="chatActions">
              <button
                className="navActionBtn"
                onClick={handleShare}
                disabled={shareLoading}
                title="Share chat link"
              >
                <i className="fa-solid fa-share-nodes"></i>
                <span>{shareLoading ? "Sharing..." : "Share"}</span>
              </button>

              <div className="exportWrapper">
                <button
                  className="navActionBtn"
                  onClick={() => {
                    setExportMenuOpen((prev) => !prev);
                    setIsOpen(false);
                  }}
                  title="Export chat"
                >
                  <i className="fa-solid fa-download"></i>
                  <span>Export</span>
                </button>
                {exportMenuOpen && (
                  <div className="exportMenu">
                    <div className="dropDownItem" onClick={handleExportMarkdown}>
                      <i className="fa-brands fa-markdown"></i> Markdown (.md)
                    </div>
                    <div className="dropDownItem" onClick={handleExportPDF}>
                      <i className="fa-solid fa-file-pdf"></i> PDF / Print
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="userIconDiv" onClick={handleProfileClick} title={user?.email}>
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt={user.name}
                className="userIcon"
                style={{ objectFit: "cover" }}
              />
            ) : (
              <span className="userIcon">
                <i className="fa-solid fa-user"></i>
              </span>
            )}
          </div>
        </div>
      </div>

      {isOpen && (
        <div className="dropDown">
          <div className="dropDownItem" style={{ cursor: "default", opacity: 0.85 }}>
            <i className="fa-solid fa-user-check"></i> {user?.name || user?.email}
          </div>
          <div className="dropDownItem" onClick={logout}>
            <i className="fa-solid fa-arrow-right-from-bracket"></i> Log out
          </div>
        </div>
      )}

      {shareModal && (
        <div className="shareModalBackdrop" onClick={() => setShareModal(null)}>
          <div className="shareModal" onClick={(e) => e.stopPropagation()}>
            <div className="shareModalHeader">
              <h3>Shareable Chat Link</h3>
              <i className="fa-solid fa-xmark" onClick={() => setShareModal(null)}></i>
            </div>
            <p className="shareModalHint">
              Anyone with this link can view a read-only snapshot of this chat.
            </p>
            <div className="shareUrlRow">
              <input type="text" readOnly value={shareModal.url} />
              <button
                onClick={async () => {
                  await navigator.clipboard.writeText(shareModal.url);
                  setShareModal((prev) => ({ ...prev, copied: true }));
                }}
              >
                {shareModal.copied ? "Copied!" : "Copy"}
              </button>
            </div>
            <div className="shareModalFooter">
              <button className="revokeBtn" onClick={handleRevokeShare}>
                Revoke link
              </button>
            </div>
          </div>
        </div>
      )}

      <Chat />

      {/* Loading spinner */}
      <ScaleLoader color="#fff" loading={loading} />

      {/* Input area */}
      <div className="chatInput">
        {(recording || transcribing || voiceError) && (
          <div className={`voiceStatus ${voiceError ? "error" : ""}`}>
            {recording
              ? "Listening... click the mic icon to stop & transcribe"
              : transcribing
              ? "Transcribing voice..."
              : voiceError}
          </div>
        )}
        <div className="inputBox">
          <input
            placeholder="Ask anything"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && getReply()}
          />
          <button
            type="button"
            id="micBtn"
            className={recording ? "recording" : ""}
            onClick={handleToggleRecording}
            disabled={transcribing}
            title={recording ? "Stop recording" : "Voice input"}
          >
            <i className={`fa-solid ${recording ? "fa-microphone-lines" : "fa-microphone"}`}></i>
          </button>
          {/* Submit button */}
          <div id="submit" onClick={getReply}>
            <i className="fa-solid fa-paper-plane"></i>
          </div>
          {/* Stop button – appears only while loading */}
          {loading && (
            <button className="stopBtn" onClick={handleStop}>
              Stop
            </button>
          )}
        </div>
        <p className="info">
          JustAi can make mistakes. Check important info. See Cookie Preferences.
        </p>
      </div>
    </div>
  );
}

export default ChatWindow;
