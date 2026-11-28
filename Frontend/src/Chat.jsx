import "./Chat.css";
import React, { useContext, useState, useEffect, useRef } from "react";
import { MyContext } from "./MyContext";
import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import "highlight.js/styles/github-dark.css";
import CodeBlock from "./CodeBlock.jsx";

function stripMarkdownForSpeech(text) {
    return (text || "")
        .replace(/```[\s\S]*?```/g, " Code block omitted. ")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/[#>*_~|-]/g, " ")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/\s+/g, " ")
        .trim();
}

function Chat() {
    const { newChat, prevChats, reply } = useContext(MyContext);
    const [latestReply, setLatestReply] = useState(null);
    const [speakingId, setSpeakingId] = useState(null);
    const chatEndRef = useRef(null);
    const utteranceRef = useRef(null);

    useEffect(() => {
        if (reply === null) {
            setLatestReply(null);
            return;
        }

        if (!prevChats?.length) return;

        const content = reply.split(" ");

        let idx = 0;
        const interval = setInterval(() => {
            setLatestReply(content.slice(0, idx + 1).join(" "));

            idx++;
            if (idx >= content.length) clearInterval(interval);
        }, 40);

        return () => clearInterval(interval);
    }, [prevChats, reply]);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [prevChats, latestReply]);

    useEffect(() => {
        return () => {
            if (window.speechSynthesis) {
                window.speechSynthesis.cancel();
            }
        };
    }, []);

    const handleSpeak = (id, rawText) => {
        if (!window.speechSynthesis) return;

        if (speakingId === id) {
            window.speechSynthesis.cancel();
            utteranceRef.current = null;
            setSpeakingId(null);
            return;
        }

        const wasBusy = window.speechSynthesis.speaking || window.speechSynthesis.pending;
        window.speechSynthesis.cancel();

        const cleanText = stripMarkdownForSpeech(rawText);
        if (!cleanText) return;

        const startSpeech = () => {
            const utterance = new SpeechSynthesisUtterance(cleanText);
            utterance.lang = "en-US";
            utterance.rate = 1;
            utterance.pitch = 1;
            utterance.volume = 1;

            const voices = window.speechSynthesis.getVoices();
            if (voices.length > 0) {
                const preferred =
                    voices.find((v) => v.localService && v.lang.startsWith("en")) ||
                    voices.find((v) => v.lang.startsWith("en")) ||
                    voices[0];
                if (preferred) utterance.voice = preferred;
            }

            utterance.onend = () => {
                utteranceRef.current = null;
                setSpeakingId(null);
            };
            utterance.onerror = () => {
                utteranceRef.current = null;
                setSpeakingId(null);
            };

            utteranceRef.current = utterance;
            setSpeakingId(id);
            window.speechSynthesis.resume();
            window.speechSynthesis.speak(utterance);
        };

        if (wasBusy) {
            setTimeout(startSpeech, 80);
        } else {
            startSpeech();
        }
    };

    return (
        <>
            {newChat && (
                <div style={{ margin: "auto", textAlign: "center" }}>
                    <h1 style={{ fontSize: "2rem", fontWeight: "600" }}>Start a New Chat!</h1>
                </div>
            )}
            {(!newChat || prevChats?.length > 0) && (
                <div className="chats">
                    {prevChats?.slice(0, -1).map((chat, idx) => (
                        <div className={chat.role === "user" ? "userDiv" : "gptDiv"} key={idx}>
                            {chat.role === "user" ? (
                                <p className="userMessage">{chat.content}</p>
                            ) : (
                                <>
                                    <ReactMarkdown rehypePlugins={[rehypeHighlight]} components={{ pre: CodeBlock }}>
                                        {chat.content}
                                    </ReactMarkdown>
                                    <button
                                        type="button"
                                        className={`speakBtn ${speakingId === idx ? "speaking" : ""}`}
                                        onClick={() => handleSpeak(idx, chat.content)}
                                        title={speakingId === idx ? "Stop reading" : "Read aloud"}
                                    >
                                        <i className={`fa-solid ${speakingId === idx ? "fa-volume-xmark" : "fa-volume-high"}`}></i>
                                        <span>{speakingId === idx ? "Stop" : "Listen"}</span>
                                    </button>
                                </>
                            )}
                        </div>
                    ))}

                    {prevChats?.length > 0 && (
                        prevChats[prevChats.length - 1].role === "user" ? (
                            <div className="userDiv" key="last-user">
                                <p className="userMessage">{prevChats[prevChats.length - 1].content}</p>
                            </div>
                        ) : latestReply === null ? (
                            <div className="gptDiv" key="non-typing">
                                <ReactMarkdown rehypePlugins={[rehypeHighlight]} components={{ pre: CodeBlock }}>
                                    {prevChats[prevChats.length - 1].content}
                                </ReactMarkdown>
                                <button
                                    type="button"
                                    className={`speakBtn ${speakingId === "last" ? "speaking" : ""}`}
                                    onClick={() => handleSpeak("last", prevChats[prevChats.length - 1].content)}
                                    title={speakingId === "last" ? "Stop reading" : "Read aloud"}
                                >
                                    <i className={`fa-solid ${speakingId === "last" ? "fa-volume-xmark" : "fa-volume-high"}`}></i>
                                    <span>{speakingId === "last" ? "Stop" : "Listen"}</span>
                                </button>
                            </div>
                        ) : (
                            <div className="gptDiv" key="typing">
                                <ReactMarkdown rehypePlugins={[rehypeHighlight]} components={{ pre: CodeBlock }}>
                                    {latestReply}
                                </ReactMarkdown>
                                <button
                                    type="button"
                                    className={`speakBtn ${speakingId === "last" ? "speaking" : ""}`}
                                    onClick={() => handleSpeak("last", prevChats[prevChats.length - 1].content)}
                                    title={speakingId === "last" ? "Stop reading" : "Read aloud"}
                                >
                                    <i className={`fa-solid ${speakingId === "last" ? "fa-volume-xmark" : "fa-volume-high"}`}></i>
                                    <span>{speakingId === "last" ? "Stop" : "Listen"}</span>
                                </button>
                            </div>
                        )
                    )}
                    <div ref={chatEndRef} />
                </div>
            )}
        </>
    );
}

export default Chat;
