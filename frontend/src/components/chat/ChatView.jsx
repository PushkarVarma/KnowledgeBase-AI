import { useEffect, useRef, useState } from "react";
import { fetchDocumentPreview } from "../../api/apiClient.js";
import { normalizeSources } from "../../utils/format.js";
import { Button, Icon } from "../common/UiComponents.jsx";
import PdfPreviewDialog from "./PdfPreviewDialog.jsx";

function renderCitedText(content, onSourceClick) {
  const parts = String(content || "").split(/(\[Source\s+\d+\])/gi);
  return parts.map((part, index) => {
    const match = part.match(/^\[Source\s+(\d+)\]$/i);
    return match ? <button key={index} className="inline-citation" onClick={() => onSourceClick(Number(match[1]))}>[{`Source ${match[1]}`}]</button> : <span key={index}>{part}</span>;
  });
}


function ChatView({ knowledgeBase, conversations, conversationsLoading, messages, activeConversationId, threadLoading, asking, onSelectConversation, onNewChat, onSend, onMenu }) {
  const [draft, setDraft] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [sourceFocus, setSourceFocus] = useState(null);
  const [preview, setPreview] = useState({ open: false, status: "closed", source: null, url: "", error: "" });
  const bottomRef = useRef(null);
  const previewUrlRef = useRef(null);
  const previewRequestRef = useRef(0);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, asking, threadLoading]);
  useEffect(() => { setDraft(""); setSourceFocus(null); closePreview(); }, [activeConversationId]);
  useEffect(() => () => {
    previewRequestRef.current += 1;
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  function closePreview() {
    previewRequestRef.current += 1;
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreview({ open: false, status: "closed", source: null, url: "", error: "" });
  }

  async function openSourcePreview(message, sourceNumber) {
    const messageKey = message._id || message.id || "message";
    const source = normalizeSources(message.sources || []).find(
      (item) => item.sourceNumber === sourceNumber
    );

    if (!source) return;

    setSourceFocus({ messageKey, sourceNumber });
    const requestId = previewRequestRef.current + 1;
    previewRequestRef.current = requestId;

    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }

    setPreview({ open: true, status: "loading", source, url: "", error: "" });

    if (!source.documentId) {
      setPreview({
        open: true,
        status: "error",
        source,
        url: "",
        error: "This saved reference does not contain a document ID. Ask a new question to create a fresh source reference.",
      });
      return;
    }

    try {
      const pdfBlob = await fetchDocumentPreview(knowledgeBase._id, source.documentId);
      if (previewRequestRef.current !== requestId) return;

      const objectUrl = URL.createObjectURL(pdfBlob);
      previewUrlRef.current = objectUrl;
      setPreview({ open: true, status: "ready", source, url: objectUrl, error: "" });
    } catch (error) {
      if (previewRequestRef.current !== requestId) return;
      setPreview({ open: true, status: "error", source, url: "", error: error.message });
    }
  }

  function submit(event) {
    event.preventDefault();
    const question = draft.trim();
    if (!question || asking) return;
    setDraft("");
    onSend(question);
  }

  return <div className="chat-workspace">
    {historyOpen && <button className="history-backdrop" onClick={() => setHistoryOpen(false)} aria-label="Close conversation history" />}
    <aside className={`conversation-sidebar ${historyOpen ? "mobile-history-open" : ""}`}>
      <div className="conversation-sidebar-header"><div><p className="eyebrow">AI WORKSPACE</p><h2>Conversations</h2></div><button className="icon-button new-conversation-button" onClick={() => { onNewChat(); setHistoryOpen(false); }} title="New conversation"><Icon name="plus" size={17}/></button></div>
      <div className="conversation-kb-label"><span className="conversation-kb-dot"/>{knowledgeBase.name}</div>
      <div className="conversation-list">
        {conversationsLoading ? <div className="conversation-loading"><span className="spinner"/> Loading…</div> : conversations.length === 0 ? <div className="conversation-empty">Your conversations will appear here.</div> : conversations.map((conversation) => <button key={conversation._id} className={`conversation-item ${activeConversationId === conversation._id ? "active" : ""}`} onClick={() => { onSelectConversation(conversation); setHistoryOpen(false); }}><span className="conversation-item-icon"><Icon name="message" size={15}/></span><span className="conversation-item-copy"><strong>{conversation.title || "New conversation"}</strong><small>{formatDate(conversation.updatedAt)}</small></span></button>)}
      </div>
      <div className="conversation-sidebar-footer"><span>Answers are generated from this knowledge base.</span></div>
    </aside>
    <section className="chat-main">
      <header className="chat-header"><button className="icon-button chat-app-menu" onClick={onMenu} aria-label="Open navigation"><Icon name="menu" /></button><div className="chat-header-icon"><Icon name="spark" size={18}/></div><div><strong>{knowledgeBase.name}</strong><span>Ask questions about your documents</span></div><div className="chat-header-right"><button className="chat-history-toggle" onClick={() => setHistoryOpen(true)}><Icon name="message" size={14}/> History</button><span className="private-pill">PRIVATE</span></div></header>
      <div className={`chat-thread ${messages.length === 0 && !threadLoading ? "chat-thread-empty" : ""}`}>
        {threadLoading ? <div className="thread-loading"><span className="spinner"/> Loading conversation…</div> : messages.length === 0 ? <div className="chat-welcome"><div className="chat-welcome-mark"><Icon name="spark" size={23}/></div><p className="eyebrow">DOCUMENT Q&A</p><h1>What would you like<br/>to understand?</h1><p>Ask a question about the documents in <strong>{knowledgeBase.name}</strong>. Answers are grounded in the sources available in this space.</p><div className="suggestion-grid"><button onClick={() => setDraft("Summarize the main ideas in these documents.")}>Summarize the main ideas <Icon name="arrow" size={13}/></button><button onClick={() => setDraft("What are the most important concepts covered?")}>Identify key concepts <Icon name="arrow" size={13}/></button><button onClick={() => setDraft("Compare the important points across the documents.")}>Compare key points <Icon name="arrow" size={13}/></button></div></div> : <div className="message-list">{messages.map((message, index) => {
          const messageKey = message._id || message.id || `${message.role}-${index}`;
          const normalizedMessageSources = normalizeSources(message.sources || []);
          return <article key={messageKey} className={`message-row message-${message.role}`}>
            <div className={`message-avatar ${message.role === "user" ? "message-avatar-user" : "message-avatar-ai"}`}>{message.role === "user" ? <Icon name="user" size={16}/> : <span>K</span>}</div>
            <div className="message-body"><div className="message-meta"><strong>{message.role === "user" ? "You" : message.role === "error" ? "Notice" : "KnowledgeBase AI"}</strong>{message.createdAt && <span>{formatDate(message.createdAt, true)}</span>}</div><div className={`message-content ${message.role === "error" ? "message-error" : ""}`}>{message.role === "assistant" ? renderCitedText(message.content, (sourceNumber) => openSourcePreview(message, sourceNumber)) : message.content}</div>
              {message.role === "assistant" && normalizedMessageSources.length > 0 && <div className="message-sources"><div className="sources-heading"><span>REFERENCES</span><span>{normalizedMessageSources.length} {normalizedMessageSources.length === 1 ? "source" : "sources"}</span></div><div className="source-list">{normalizedMessageSources.map((source) => <button type="button" key={`${source.chunkId || source.documentId || source.sourceNumber}-${source.sourceNumber}`} className={`source-item source-item-button ${sourceFocus?.messageKey === messageKey && sourceFocus?.sourceNumber === source.sourceNumber ? "source-highlight" : ""}`} onClick={() => openSourcePreview(message, source.sourceNumber)} title="Open the cited page in the original PDF"><span className="source-number">{source.sourceNumber}</span><span className="source-copy"><strong>{source.documentName}</strong><span>{source.pageNumber ? `Page ${source.pageNumber}` : "Document excerpt"}</span>{source.snippet && <span className="source-snippet">{source.snippet}</span>}<span className="source-open-label">Open PDF <Icon name="arrow" size={12}/></span></span></button>)}</div></div>}
            </div>
          </article>;
        })}{asking && <div className="message-row message-assistant"><div className="message-avatar message-avatar-ai"><span>K</span></div><div className="message-body"><div className="message-meta"><strong>KnowledgeBase AI</strong></div><div className="thinking-indicator"><i/><i/><i/><span>Reading your documents…</span></div></div></div>}<div ref={bottomRef}/></div>}
      </div>
      <div className="chat-composer-wrap"><form className="chat-composer" onSubmit={submit}><textarea value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); submit(event); } }} placeholder="Ask a question about your documents…" rows={1} disabled={asking}/><div className="composer-footer"><span><Icon name="file" size={13}/> Responses use documents from this knowledge base</span><Button type="submit" size="sm" disabled={!draft.trim() || asking}><span>Send</span><Icon name="send" size={14}/></Button></div></form><p className="composer-disclaimer">AI responses can be incomplete. Verify important details against the cited source documents.</p></div>
    </section>
    <PdfPreviewDialog preview={preview} onClose={closePreview}/>
  </div>;
}

export default ChatView;
