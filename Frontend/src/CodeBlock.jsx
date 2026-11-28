import { useState, useEffect, useId } from "react";
import "./CodeBlock.css";

function extractText(node) {
  if (typeof node === "string") return node;
  if (typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (node?.props?.children !== undefined) return extractText(node.props.children);
  return "";
}

function getLanguage(children) {
  const child = Array.isArray(children) ? children[0] : children;
  const className = child?.props?.className || "";
  const match = className.match(/language-([a-zA-Z0-9_+-]+)/);
  return match ? match[1].toLowerCase() : "text";
}

function buildHtmlPreviewDoc(code, lang) {
  if (lang === "svg") {
    return `<!doctype html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#fff;">${code}</body></html>`;
  }
  if (lang === "mermaid") {
    const safeCode = JSON.stringify(code);
    return `<!doctype html>
<html>
<head>
  <script src="https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js"></script>
</head>
<body style="margin:0;padding:16px;background:#ffffff;display:flex;justify-content:center;font-family:sans-serif;">
  <div id="output" style="width:100%;display:flex;justify-content:center;"></div>
  <script>
    mermaid.initialize({ startOnLoad: false, theme: 'default', suppressErrorRendering: true });
    (async () => {
      try {
        const { svg } = await mermaid.render('mermaid-graph', ${safeCode});
        document.getElementById('output').innerHTML = svg;
      } catch (err) {
        document.getElementById('output').innerHTML =
          '<div style="color:#b91c1c;background:#fef2f2;border:1px solid #fecaca;padding:12px;border-radius:8px;max-width:90%;font-size:13px;">' +
          '<strong>Mermaid syntax error in generated diagram:</strong><pre style="white-space:pre-wrap;margin:6px 0 0;">' +
          (err?.message || String(err)).replace(/</g, '&lt;') +
          '</pre></div>';
      }
    })();
  </script>
</body>
</html>`;
  }
  return code;
}

function buildJsRunnerDoc(code, runId) {
  const safeCode = JSON.stringify(code);
  const safeRunId = JSON.stringify(runId);
  return `<!doctype html>
<html>
<body>
<script>
(function() {
  const runId = ${safeRunId};
  function send(level, args) {
    const text = args.map(a => {
      if (typeof a === 'object') {
        try { return JSON.stringify(a, null, 2); } catch { return String(a); }
      }
      return String(a);
    }).join(' ');
    parent.postMessage({ type: 'justai-js-log', runId, level, text }, '*');
  }
  console.log = (...args) => send('log', args);
  console.info = (...args) => send('log', args);
  console.warn = (...args) => send('warn', args);
  console.error = (...args) => send('error', args);
  window.onerror = (msg, src, line, col, err) => {
    send('error', [err ? err.toString() : msg]);
  };
  try {
    const result = eval(${safeCode});
    if (result !== undefined) send('result', [result]);
  } catch (err) {
    send('error', [err.toString()]);
  }
})();
</script>
</body>
</html>`;
}

function CodeBlock({ children }) {
  const [copied, setCopied] = useState(false);
  const [mode, setMode] = useState("code"); // "code" | "preview"
  const [jsLogs, setJsLogs] = useState([]);
  const [jsRunnerKey, setJsRunnerKey] = useState(0);
  const [showJsRunner, setShowJsRunner] = useState(false);
  const runId = useId();

  const lang = getLanguage(children);
  const rawCode = extractText(children).replace(/\n$/, "");

  const isHtmlPreviewable = ["html", "htm", "svg", "mermaid"].includes(lang);
  const isJsRunnable = ["javascript", "js"].includes(lang);

  useEffect(() => {
    if (!showJsRunner) return;
    const onMessage = (e) => {
      if (e.data?.type === "justai-js-log" && e.data?.runId === runId) {
        setJsLogs((prev) => [...prev, { level: e.data.level, text: e.data.text }]);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [showJsRunner, runId]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleRunJs = () => {
    setJsLogs([]);
    setShowJsRunner(true);
    setJsRunnerKey((k) => k + 1);
  };

  return (
    <div className="codeBlockContainer">
      <div className="codeBlockHeader">
        <span className="codeLang">{lang}</span>
        <div className="codeBlockActions">
          {isHtmlPreviewable && (
            <button
              type="button"
              className={`codeActionBtn ${mode === "preview" ? "active" : ""}`}
              onClick={() => setMode((m) => (m === "code" ? "preview" : "code"))}
            >
              <i className={`fa-solid ${mode === "code" ? "fa-play" : "fa-code"}`}></i>
              <span>{mode === "code" ? "Preview" : "Code"}</span>
            </button>
          )}

          {isJsRunnable && (
            <button type="button" className="codeActionBtn" onClick={handleRunJs}>
              <i className="fa-solid fa-play"></i>
              <span>Run</span>
            </button>
          )}

          <button type="button" className="codeActionBtn" onClick={handleCopy}>
            <i className={`fa-solid ${copied ? "fa-check" : "fa-copy"}`}></i>
            <span>{copied ? "Copied!" : "Copy"}</span>
          </button>
        </div>
      </div>

      {mode === "preview" && isHtmlPreviewable ? (
        <div className="artifactPreviewWrapper">
          <iframe
            title={`preview-${runId}`}
            className="artifactIframe"
            sandbox="allow-scripts"
            srcDoc={buildHtmlPreviewDoc(rawCode, lang)}
          />
        </div>
      ) : (
        <pre className="codeBlockPre">{children}</pre>
      )}

      {showJsRunner && isJsRunnable && (
        <div className="jsOutputPanel">
          <div className="jsOutputHeader">
            <span>Console Output</span>
            <button
              type="button"
              className="jsCloseBtn"
              onClick={() => setShowJsRunner(false)}
              title="Close output"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
          <iframe
            key={jsRunnerKey}
            title={`js-runner-${runId}`}
            style={{ display: "none" }}
            sandbox="allow-scripts"
            srcDoc={buildJsRunnerDoc(rawCode, runId)}
          />
          <div className="jsOutputBody">
            {jsLogs.length === 0 ? (
              <span className="jsEmpty">(No console output)</span>
            ) : (
              jsLogs.map((entry, idx) => (
                <div key={idx} className={`jsLogLine jsLog-${entry.level}`}>
                  {entry.level === "result" ? `← ${entry.text}` : entry.text}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default CodeBlock;
