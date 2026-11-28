import "./Chat.css";
import React, { useContext, useState, useEffect, useRef } from "react";
import { MyContext } from "./MyContext";
import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import "highlight.js/styles/github-dark.css";
import CodeBlock from "./CodeBlock.jsx";

function Chat() {
    const {newChat, prevChats, reply} = useContext(MyContext);
    const [latestReply, setLatestReply] = useState(null);
    const chatEndRef = useRef(null);

    useEffect(() => {
        if(reply === null) {
            setLatestReply(null); //prevchat load
            return;
        }

        if(!prevChats?.length) return;

        const content = reply.split(" "); //individual words

        let idx = 0;
        const interval = setInterval(() => {
            setLatestReply(content.slice(0, idx+1).join(" "));

            idx++;
            if(idx >= content.length) clearInterval(interval);
        }, 40);

        return () => clearInterval(interval);

    }, [prevChats, reply]);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [prevChats, latestReply]);

    return (
        <>
            {newChat && (
                <div style={{ margin: "auto", textAlign: "center" }}>
                    <h1 style={{ fontSize: "2rem", fontWeight: "600" }}>Start a New Chat!</h1>
                </div>
            )}
            {(!newChat || prevChats?.length > 0) && (
                <div className="chats">
                    {
                        prevChats?.slice(0, -1).map((chat, idx) => 
                            <div className={chat.role === "user"? "userDiv" : "gptDiv"} key={idx}>
                                {
                                    chat.role === "user"? 
                                    <p className="userMessage">{chat.content}</p> : 
                                    <ReactMarkdown rehypePlugins={[rehypeHighlight]} components={{ pre: CodeBlock }}>{chat.content}</ReactMarkdown>
                                }
                            </div>
                        )
                    }

                    {
                        prevChats?.length > 0 && (
                            prevChats[prevChats.length - 1].role === "user" ? (
                                <div className="userDiv" key={"last-user"}>
                                    <p className="userMessage">{prevChats[prevChats.length - 1].content}</p>
                                </div>
                            ) : latestReply === null ? (
                                <div className="gptDiv" key={"non-typing"} >
                                    <ReactMarkdown rehypePlugins={[rehypeHighlight]} components={{ pre: CodeBlock }}>{prevChats[prevChats.length-1].content}</ReactMarkdown>
                                </div>
                            ) : (
                                <div className="gptDiv" key={"typing"} >
                                    <ReactMarkdown rehypePlugins={[rehypeHighlight]} components={{ pre: CodeBlock }}>{latestReply}</ReactMarkdown>
                                </div>
                            )
                        )
                    }
                    <div ref={chatEndRef} />
                </div>
            )}
        </>
    )
}

export default Chat;
