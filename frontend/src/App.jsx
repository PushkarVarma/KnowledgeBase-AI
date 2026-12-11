import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  askQuestion,
  createKnowledgeBase,
  deleteKnowledgeBase,
  getApiHealth,
  getConversation,
  getConversations,
  getCurrentUser,
  getDocuments,
  fetchDocumentPreview,
  getKnowledgeBases,
  loginUser,
  logoutUser,
  registerUser,
  updateKnowledgeBase,
  uploadDocuments,
} from "./api/apiClient.js";
import { formatBytes, formatDate, getInitials, normalizeSources } from "./utils/format.js";

function Icon({ name, size = 18, strokeWidth = 1.8 }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth, strokeLinecap: "round", strokeLinejoin: "round" };
  const icons = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    database: <><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/></>,
    chat: <><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H7l-4 2v-6.5A7.5 7.5 0 1 1 20 11.5Z"/><path d="M8 10h8M8 14h5"/></>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></>,
    upload: <><path d="M12 16V4m-4 4 4-4 4 4"/><path d="M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/></>,
    chevron: <><path d="m9 18 6-6-6-6"/></>,
    down: <><path d="m6 9 6 6 6-6"/></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10"/></>,
    more: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></>,
    edit: <><path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z"/></>,
    trash: <><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6M10 11v5M14 11v5"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    check: <><path d="m5 12 4 4L19 6"/></>,
    alert: <><path d="M12 3 2.8 19a1.5 1.5 0 0 0 1.3 2.2h15.8a1.5 1.5 0 0 0 1.3-2.2L12 3Z"/><path d="M12 9v4m0 3h.01"/></>,
    x: <><path d="m18 6-12 12M6 6l12 12"/></>,
    send: <><path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/></>,
    book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22Z"/><path d="M4 5.5V22m4-14h8m-8 4h8"/></>,
    user: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
    spark: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>,
    arrowLeft: <><path d="m14 18-6-6 6-6M8 12h13"/></>,
    message: <><path d="M21 15a4 4 0 0 1-4 4H7l-4 2V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z"/><path d="M8 9h8m-8 4h6"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...common}>{icons[name] || icons.spark}</svg>;
}

function Button({ children, variant = "primary", size = "md", className = "", disabled, ...props }) {
  return <button className={`button button-${variant} button-${size} ${className}`} disabled={disabled} {...props}>{children}</button>;
}

function StatusBadge({ status }) {
  const normalized = (status || "unknown").toUpperCase();
  const labels = {
    READY: "Ready",
    FAILED: "Failed",
    PROCESSING: "Processing",
    UPLOADED: "Uploaded",
    DUPLICATE: "Duplicate",
    REJECTED: "Rejected",
  };
  const label = labels[normalized] || normalized.toLowerCase();
  return <span className={`status-badge status-${normalized.toLowerCase()}`}><span className="status-indicator" />{label}</span>;
}

function EmptyState({ icon = "file", title, description, action }) {
  return <div className="empty-state"><div className="empty-icon"><Icon name={icon} size={22} /></div><h3>{title}</h3><p>{description}</p>{action}</div>;
}

function Toast({ toast, onClose }) {
  if (!toast) return null;
  return <div className={`toast toast-${toast.type || "info"}`} role="status"><span className="toast-icon"><Icon name={toast.type === "error" ? "alert" : "check"} size={17} /></span><span>{toast.message}</span><button className="icon-button toast-close" onClick={onClose} aria-label="Dismiss notification"><Icon name="x" size={15} /></button></div>;
}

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

function AppSidebar({ user, view, knowledgeBases, selectedKb, onNavigate, onSelectKnowledgeBase, onNewKnowledgeBase, onLogout, mobileOpen, onClose }) {
  return <>
    {mobileOpen && <button className="sidebar-backdrop" onClick={onClose} aria-label="Close navigation" />}
    <aside className={`app-sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
      <div className="sidebar-brand"><span className="brand-mark brand-mark-dark">K</span><span>KnowledgeBase<span className="brand-ai"> AI</span></span><button className="icon-button sidebar-close" onClick={onClose} aria-label="Close navigation"><Icon name="x" /></button></div>
      <div className="sidebar-section-label">WORKSPACE</div>
      <nav className="primary-nav" aria-label="Main navigation">
        <button className={`nav-item ${view === "dashboard" ? "active" : ""}`} onClick={() => onNavigate("dashboard")}><Icon name="grid" /><span>Overview</span></button>
        <button className={`nav-item ${view === "knowledge-bases" || view === "knowledge-base" ? "active" : ""}`} onClick={() => onNavigate("knowledge-bases")}><Icon name="database" /><span>Knowledge bases</span><span className="nav-count">{knowledgeBases.length}</span></button>
        <button className={`nav-item ${view === "chat" ? "active" : ""}`} onClick={() => onNavigate("chat")}><Icon name="chat" /><span>AI workspace</span></button>
      </nav>
      <div className="sidebar-list-header"><span>YOUR KNOWLEDGE BASES</span><button className="icon-button sidebar-add" onClick={onNewKnowledgeBase} aria-label="Create knowledge base"><Icon name="plus" size={16} /></button></div>
      <div className="sidebar-knowledge-list">
        {knowledgeBases.length === 0 ? <p className="sidebar-empty">Your knowledge bases will appear here.</p> : knowledgeBases.slice(0, 7).map((kb) => <button key={kb._id} className={`sidebar-kb ${selectedKb?._id === kb._id && view !== "dashboard" && view !== "knowledge-bases" ? "selected" : ""}`} onClick={() => onSelectKnowledgeBase(kb)} title={kb.name}><span className="sidebar-kb-icon"><Icon name="book" size={15} /></span><span className="sidebar-kb-name">{kb.name}</span></button>)}
      </div>
      <div className="sidebar-bottom">
        <div className="sidebar-user"><div className="avatar">{getInitials(user?.name)}</div><div className="sidebar-user-details"><strong>{user?.name || "User"}</strong><span>{user?.email || ""}</span></div><button className="icon-button logout-button" onClick={onLogout} aria-label="Sign out" title="Sign out"><Icon name="logout" size={17} /></button></div>
        <div className="sidebar-version">KNOWLEDGEBASE AI <span>·</span> PRIVATE BETA</div>
      </div>
    </aside>
  </>;
}

function Topbar({ title, subtitle, onMenu, action }) {
  return <header className="topbar"><div className="topbar-title-wrap"><button className="icon-button mobile-menu-button" onClick={onMenu} aria-label="Open navigation"><Icon name="menu" /></button><div><div className="topbar-title">{title}</div>{subtitle && <div className="topbar-subtitle">{subtitle}</div>}</div></div>{action && <div className="topbar-action">{action}</div>}</header>;
}

function MetricCard({ label, value, caption, icon }) {
  return <article className="metric-card"><div className="metric-top"><span>{label}</span><span className="metric-icon"><Icon name={icon} size={17} /></span></div><div className="metric-value">{value}</div><div className="metric-caption">{caption}</div></article>;
}

function KnowledgeBaseCard({ knowledgeBase, documentsCount = 0, onOpen, onEdit, onDelete }) {
  return <article className="kb-card">
    <button className="kb-card-main" onClick={onOpen}>
      <div className="kb-card-icon"><Icon name="database" size={20} /></div>
      <div className="kb-card-content"><h3>{knowledgeBase.name}</h3><p>{knowledgeBase.description || "No description added yet."}</p></div>
      <Icon name="chevron" size={17} />
    </button>
    <div className="kb-card-footer"><span><Icon name="file" size={14} />{documentsCount} {documentsCount === 1 ? "document" : "documents"}</span><span>Updated {formatDate(knowledgeBase.updatedAt)}</span><div className="kb-card-actions"><button className="icon-button" onClick={onEdit} aria-label={`Edit ${knowledgeBase.name}`}><Icon name="edit" size={15} /></button><button className="icon-button" onClick={onDelete} aria-label={`Delete ${knowledgeBase.name}`}><Icon name="trash" size={15} /></button></div></div>
  </article>;
}

function DashboardView({ user, knowledgeBases, stats, loading, onCreate, onOpenKb, onGoKbs, onGoChat }) {
  const firstName = user?.name?.trim().split(/\s+/)[0] || "there";
  return <div className="page-content dashboard-view">
    <section className="welcome-panel"><div className="welcome-copy"><p className="eyebrow eyebrow-light">YOUR DOCUMENT WORKSPACE</p><h1>Good to see you,<br /><span>{firstName}.</span></h1><p>Keep your documents organized and get clear, cited answers from the information you trust.</p><div className="welcome-actions"><Button onClick={onCreate}><Icon name="plus" size={16} /> New knowledge base</Button><Button variant="light-outline" onClick={onGoChat}><Icon name="chat" size={16} /> Open AI workspace</Button></div></div><div className="welcome-graphic" aria-hidden="true"><div className="graphic-sheet sheet-back"/><div className="graphic-sheet sheet-middle"/><div className="graphic-sheet sheet-front"><div className="graphic-lines"><i/><i/><i/><i/></div><div className="graphic-stamp">K.</div></div></div><div className="welcome-index">01 <span>/</span> PRIVATE KNOWLEDGE</div></section>
    <div className="section-heading-row"><div><p className="eyebrow">AT A GLANCE</p><h2>Your workspace</h2></div><span className="section-note">A live view of your saved knowledge</span></div>
    <div className="metric-grid"><MetricCard label="Knowledge bases" value={loading ? "—" : stats.knowledgeBases} caption="Organized workspaces" icon="database"/><MetricCard label="Documents" value={loading ? "—" : stats.documents} caption="Uploaded PDF files" icon="file"/><MetricCard label="Conversations" value={loading ? "—" : stats.conversations} caption="Saved AI conversations" icon="chat"/></div>
    <div className="section-heading-row section-heading-spaced"><div><p className="eyebrow">RECENT ACTIVITY</p><h2>Recent knowledge bases</h2></div><button className="text-button" onClick={onGoKbs}>View all <Icon name="arrow" size={14}/></button></div>
    {knowledgeBases.length === 0 ? <EmptyState icon="database" title="Start with a knowledge base" description="Create your first workspace, upload PDFs, and start asking questions about your documents." action={<Button onClick={onCreate}><Icon name="plus" size={16}/> Create knowledge base</Button>} /> : <div className="recent-kb-grid">{knowledgeBases.slice(0, 3).map((kb) => <KnowledgeBaseCard key={kb._id} knowledgeBase={kb} documentsCount={stats.documentsByKb[kb._id] || 0} onOpen={() => onOpenKb(kb)} onEdit={() => onOpenKb(kb, "edit")} onDelete={() => onOpenKb(kb, "delete")} />)}</div>}
    <div className="workflow-strip"><div className="workflow-title"><span className="workflow-step">HOW IT WORKS</span><h3>From files to useful answers.</h3></div><div className="workflow-item"><span>01</span><div><strong>Create a space</strong><p>Keep each topic or project in its own knowledge base.</p></div></div><div className="workflow-item"><span>02</span><div><strong>Add your documents</strong><p>Upload PDFs and let the system prepare them for search.</p></div></div><div className="workflow-item"><span>03</span><div><strong>Ask with context</strong><p>Get answers grounded in your uploaded sources.</p></div></div></div>
  </div>;
}

function KnowledgeBasesView({ knowledgeBases, stats, onCreate, onOpen, onEdit, onDelete }) {
  return <div className="page-content"><div className="page-intro"><div><p className="eyebrow">YOUR LIBRARY</p><h1>Knowledge bases</h1><p>Organize documents by subject, project, or area of work.</p></div><Button onClick={onCreate}><Icon name="plus" size={16}/> New knowledge base</Button></div>
    {knowledgeBases.length === 0 ? <EmptyState icon="database" title="No knowledge bases yet" description="Create a knowledge base to give your documents a dedicated, searchable home." action={<Button onClick={onCreate}><Icon name="plus" size={16}/> Create knowledge base</Button>} /> : <div className="kb-grid">{knowledgeBases.map((kb) => <KnowledgeBaseCard key={kb._id} knowledgeBase={kb} documentsCount={stats.documentsByKb[kb._id] || 0} onOpen={() => onOpen(kb)} onEdit={() => onEdit(kb)} onDelete={() => onDelete(kb)} />)}</div>}
  </div>;
}

function DocumentRow({ document }) {
  return <div className="document-row"><div className="document-file-icon"><Icon name="file" size={19}/></div><div className="document-main"><strong>{document.originalName}</strong><span>{formatBytes(document.sizeBytes)} <i>·</i> Added {formatDate(document.createdAt)}</span>{document.errorMessage && <span className="document-error">{document.errorMessage}</span>}</div><div className="document-meta">{document.pageCount ? `${document.pageCount} pages` : "PDF document"}</div><StatusBadge status={document.status}/></div>;
}

function KnowledgeBaseView({ knowledgeBase, documents, documentsLoading, tab, setTab, onUpload, uploading, uploadResults, onChat, onEdit, onDelete }) {
  const fileInput = useRef(null);
  function handleFile(event) {
    const files = Array.from(event.target.files || []);
    if (files.length) onUpload(files);
    event.target.value = "";
  }
  const readyCount = documents.filter((doc) => doc.status === "READY").length;
  return <div className="page-content">
    <div className="breadcrumb-row"><button className="text-button breadcrumb-back" onClick={() => setTab("overview")}><Icon name="database" size={14}/> Knowledge bases</button><Icon name="chevron" size={13}/><span>{knowledgeBase.name}</span><div className="breadcrumb-actions"><button className="icon-button" onClick={onEdit} title="Edit knowledge base"><Icon name="edit" size={16}/></button><button className="icon-button" onClick={onDelete} title="Delete knowledge base"><Icon name="trash" size={16}/></button></div></div>
    <div className="kb-detail-heading"><div className="kb-detail-mark"><Icon name="database" size={22}/></div><div className="kb-detail-heading-copy"><p className="eyebrow">KNOWLEDGE BASE</p><h1>{knowledgeBase.name}</h1><p>{knowledgeBase.description || "A private space for your documents and conversations."}</p></div><div className="kb-detail-cta"><Button onClick={onChat}><Icon name="chat" size={16}/> Ask your documents</Button></div></div>
    <div className="kb-tabs" role="tablist"><button className={tab === "overview" ? "selected" : ""} onClick={() => setTab("overview")} role="tab">Overview</button><button className={tab === "documents" ? "selected" : ""} onClick={() => setTab("documents")} role="tab">Documents <span>{documents.length}</span></button></div>
    {tab === "overview" ? <>
      <div className="kb-stats-row"><div className="kb-stat"><span>Documents</span><strong>{documents.length}</strong></div><div className="kb-stat"><span>Ready to query</span><strong>{readyCount}</strong></div><div className="kb-stat"><span>Created</span><strong className="kb-date-stat">{formatDate(knowledgeBase.createdAt)}</strong></div></div>
      <div className="section-heading-row section-heading-spaced"><div><p className="eyebrow">CONTENT</p><h2>Recent documents</h2></div><button className="text-button" onClick={() => setTab("documents")}>View all <Icon name="arrow" size={14}/></button></div>
      {documentsLoading ? <div className="loading-row"><span className="spinner"/> Loading documents…</div> : documents.length === 0 ? <EmptyState icon="file" title="No documents in this space" description="Upload a PDF to make its content searchable and available in AI conversations." action={<Button onClick={() => fileInput.current?.click()}><Icon name="upload" size={16}/> Upload PDF</Button>} /> : <div className="document-list">{documents.slice(0, 4).map((doc) => <DocumentRow key={doc._id} document={doc}/>)}</div>}
    </> : <>
      <div className="documents-heading"><div><p className="eyebrow">SOURCE LIBRARY</p><h2>Documents <span className="count-light">{documents.length}</span></h2><p>PDF files processed for retrieval in this knowledge base.</p></div><Button onClick={() => fileInput.current?.click()} disabled={uploading}><Icon name="upload" size={16}/>{uploading ? "Uploading PDFs…" : "Upload PDFs"}</Button></div>
      {uploadResults.length > 0 && <section className="upload-results" aria-live="polite">
        <div className="upload-results-heading"><strong>Latest upload results</strong><span>{uploadResults.length} {uploadResults.length === 1 ? "file" : "files"}</span></div>
        <div className="upload-results-list">{uploadResults.map((item, index) => <div className="upload-result-row" key={`${item.documentId || item.originalName || "upload"}-${index}`}>
          <span className="upload-result-name" title={item.originalName}>{item.originalName || "Selected PDF"}</span>
          <StatusBadge status={item.status}/>
          {(item.message || item.error) && <span className="upload-result-message">{item.message || item.error}</span>}
        </div>)}</div>
      </section>}
      {documentsLoading ? <div className="loading-row"><span className="spinner"/> Loading documents…</div> : documents.length === 0 ? <EmptyState icon="file" title="Your library is empty" description="Upload your first PDF. The document will be processed before it can be used in answers." action={<Button onClick={() => fileInput.current?.click()}><Icon name="upload" size={16}/> Choose PDFs</Button>} /> : <div className="document-list">{documents.map((doc) => <DocumentRow key={doc._id} document={doc}/>)}</div>}
      <div className="upload-note"><Icon name="alert" size={15}/> PDF files only. Select up to 10 PDFs at a time; each file must meet the server's configured size limit.</div>
    </>}
    <input ref={fileInput} className="visually-hidden" type="file" accept="application/pdf,.pdf" multiple onChange={handleFile}/>
  </div>;
}


function PdfPreviewDialog({ preview, onClose }) {
  useEffect(() => {
    if (!preview.open) return undefined;

    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [preview.open, onClose]);

  if (!preview.open) return null;

  const pageLabel = preview.source?.pageNumber
    ? `Page ${preview.source.pageNumber}`
    : "Page not identified";
  const pageFragment = preview.source?.pageNumber
    ? `#page=${preview.source.pageNumber}&zoom=page-width&toolbar=1`
    : "#toolbar=1";
  const viewerUrl = preview.url ? `${preview.url}${pageFragment}` : "";

  return <div className="pdf-preview-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="pdf-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="pdf-preview-title">
      <header className="pdf-preview-header">
        <div className="pdf-preview-heading">
          <p className="eyebrow">CITED DOCUMENT · SOURCE {preview.source?.sourceNumber}</p>
          <h2 id="pdf-preview-title">{preview.source?.documentName || "Document preview"}</h2>
          <span>{pageLabel}</span>
        </div>
        <div className="pdf-preview-actions">
          {preview.status === "ready" && <a className="pdf-open-new-tab" href={viewerUrl} target="_blank" rel="noreferrer">Open in new tab <Icon name="arrow" size={14}/></a>}
          <button className="icon-button" onClick={onClose} aria-label="Close PDF preview"><Icon name="x"/></button>
        </div>
      </header>
      {preview.status === "loading" && <div className="pdf-preview-state"><span className="spinner spinner-large"/><strong>Opening source document…</strong><span>Loading the original PDF from your knowledge base.</span></div>}
      {preview.status === "error" && <div className="pdf-preview-state pdf-preview-error"><Icon name="alert" size={22}/><strong>Unable to open this PDF</strong><span>{preview.error || "The document could not be loaded."}</span></div>}
      {preview.status === "ready" && <iframe className="pdf-preview-frame" title={`PDF preview: ${preview.source?.documentName || "source document"}`} src={viewerUrl} /> }
    </section>
  </div>;
}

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

function Modal({ modal, onClose, onSubmit, busy }) {
  const [name, setName] = useState(modal?.knowledgeBase?.name || "");
  const [description, setDescription] = useState(modal?.knowledgeBase?.description || "");
  if (!modal) return null;
  const isDelete = modal.type === "delete";
  const isEdit = modal.type === "edit";
  const title = isDelete ? "Delete knowledge base?" : isEdit ? "Edit knowledge base" : "Create a knowledge base";
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button className="icon-button modal-close" onClick={onClose} aria-label="Close dialog"><Icon name="x"/></button><div className="modal-icon"><Icon name={isDelete ? "trash" : isEdit ? "edit" : "database"} size={20}/></div><p className="eyebrow">{isDelete ? "REMOVE WORKSPACE" : "WORKSPACE SETTINGS"}</p><h2 id="modal-title">{title}</h2>{isDelete ? <><p className="modal-description">You are about to delete <strong>{modal.knowledgeBase.name}</strong> from your workspace. This action cannot be undone. Document and conversation cleanup is not exposed by the current backend API.</p><div className="modal-actions"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="danger" disabled={busy} onClick={() => onSubmit({})}>{busy ? "Deleting…" : "Delete knowledge base"}</Button></div></> : <form onSubmit={(event) => { event.preventDefault(); onSubmit({ name: name.trim(), description: description.trim() }); }}><label className="field"><span>Name</span><input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Research Library" minLength={2} maxLength={100} required/></label><label className="field"><span>Description <em>Optional</em></span><textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What will you keep in this knowledge base?" rows={3} maxLength={500}/><small>{description.length}/500</small></label><div className="modal-actions"><Button variant="secondary" type="button" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy || name.trim().length < 2}>{busy ? "Saving…" : isEdit ? "Save changes" : "Create knowledge base"}</Button></div></form>}</section></div>;
}

export default function App() {
  const [auth, setAuth] = useState({ status: "checking", user: null, error: "" });
  const [view, setView] = useState("dashboard");
  const [knowledgeBases, setKnowledgeBases] = useState([]);
  const [selectedKb, setSelectedKb] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadResults, setUploadResults] = useState([]);
  const [kbTab, setKbTab] = useState("overview");
  const [conversations, setConversations] = useState([]);
  const [conversationsLoading, setConversationsLoading] = useState(false);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [asking, setAsking] = useState(false);
  const [modal, setModal] = useState(null);
  const [modalBusy, setModalBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [stats, setStats] = useState({ knowledgeBases: 0, documents: 0, conversations: 0, documentsByKb: {} });

  const notify = useCallback((message, type = "success") => {
    setToast({ message, type });
    window.clearTimeout(notify.timeoutId);
    notify.timeoutId = window.setTimeout(() => setToast(null), 4200);
  }, []);

  const refreshKnowledgeBases = useCallback(async () => {
    const response = await getKnowledgeBases();
    const items = response.data.knowledgeBases || [];
    setKnowledgeBases(items);
    return items;
  }, []);

  const refreshStats = useCallback(async (items) => {
    const baseList = items || knowledgeBases;
    if (!baseList.length) {
      setStats({ knowledgeBases: 0, documents: 0, conversations: 0, documentsByKb: {} });
      return;
    }
    const results = await Promise.all(baseList.map(async (kb) => {
      const [docsResult, conversationsResult] = await Promise.allSettled([getDocuments(kb._id), getConversations(kb._id)]);
      const docs = docsResult.status === "fulfilled" ? docsResult.value.data.documents || [] : [];
      const convos = conversationsResult.status === "fulfilled" ? conversationsResult.value.data.conversations || [] : [];
      return { id: kb._id, docs: docs.length, conversations: convos.length };
    }));
    const documentsByKb = Object.fromEntries(results.map((item) => [item.id, item.docs]));
    setStats({ knowledgeBases: baseList.length, documents: results.reduce((sum, item) => sum + item.docs, 0), conversations: results.reduce((sum, item) => sum + item.conversations, 0), documentsByKb });
  }, [knowledgeBases]);

  const loadDocuments = useCallback(async (knowledgeBaseId) => {
    setDocumentsLoading(true);
    try {
      const response = await getDocuments(knowledgeBaseId);
      setDocuments(response.data.documents || []);
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setDocumentsLoading(false);
    }
  }, [notify]);

  const loadConversations = useCallback(async (knowledgeBaseId) => {
    setConversationsLoading(true);
    try {
      const response = await getConversations(knowledgeBaseId);
      setConversations(response.data.conversations || []);
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setConversationsLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    let active = true;
    getCurrentUser().then(async (response) => {
      if (!active) return;
      const user = response.data.user;
      setAuth({ status: "authenticated", user, error: "" });
      setWorkspaceLoading(true);
      try {
        const kbResponse = await getKnowledgeBases();
        if (!active) return;
        const items = kbResponse.data.knowledgeBases || [];
        setKnowledgeBases(items);
        await refreshStats(items);
      } catch (error) {
        if (active) notify(error.message, "error");
      } finally {
        if (active) setWorkspaceLoading(false);
      }
    }).catch((error) => {
      if (!active) return;
      setAuth({ status: "unauthenticated", user: null, error: error.status === 401 ? "" : error.message });
    });
    return () => { active = false; };
  // The session check is intentionally a one-time operation on app mount.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAuthenticated(user) {
    setAuth({ status: "authenticated", user, error: "" });
    setWorkspaceLoading(true);
    try {
      const items = await refreshKnowledgeBases();
      await refreshStats(items);
      setView("dashboard");
      notify("You are signed in.");
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setWorkspaceLoading(false);
    }
  }

  async function handleLogout() {
    try { await logoutUser(); } catch { /* The local session is cleared even if logout request fails. */ }
    setAuth({ status: "unauthenticated", user: null, error: "" });
    setKnowledgeBases([]); setSelectedKb(null); setDocuments([]); setConversations([]); setMessages([]); setActiveConversationId(null); setView("dashboard");
  }

  async function selectKnowledgeBase(knowledgeBase, destination = "knowledge-base") {
    setSelectedKb(knowledgeBase);
    setUploadResults([]);
    setKbTab("overview");
    setActiveConversationId(null);
    setMessages([]);
    setView(destination);
    setMobileOpen(false);
    await Promise.all([loadDocuments(knowledgeBase._id), loadConversations(knowledgeBase._id)]);
  }

  async function navigate(nextView) {
    setMobileOpen(false);
    if (nextView === "chat" && !selectedKb) {
      if (knowledgeBases[0]) await selectKnowledgeBase(knowledgeBases[0], "chat");
      else setView("knowledge-bases");
      return;
    }
    setView(nextView);
    if (nextView === "chat" && selectedKb) await loadConversations(selectedKb._id);
  }

  async function openConversation(conversation) {
    if (!selectedKb) return;
    setActiveConversationId(conversation._id);
    setThreadLoading(true);
    setMessages([]);
    try {
      const response = await getConversation(selectedKb._id, conversation._id);
      setMessages((response.data.messages || []).map((message) => ({ ...message, sources: normalizeSources(message.sources || []) })));
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setThreadLoading(false);
    }
  }

  function startNewChat() {
    setActiveConversationId(null);
    setMessages([]);
    setView("chat");
  }

  async function sendQuestion(question) {
    if (!selectedKb || asking) return;
    setAsking(true);
    const userMessage = { id: `local-${Date.now()}`, role: "user", content: question, createdAt: new Date().toISOString() };
    setMessages((current) => [...current, userMessage]);
    try {
      const response = await askQuestion(selectedKb._id, question, activeConversationId);
      const data = response.data;
      setActiveConversationId(data.conversationId);
      setMessages((current) => [...current, {
        id: `answer-${Date.now()}`,
        role: "assistant",
        content: data.answer,
        sources: normalizeSources(data.sources || []),
        createdAt: new Date().toISOString(),
      }]);
      await loadConversations(selectedKb._id);
      setStats((current) => ({ ...current, conversations: Math.max(current.conversations, conversations.length + 1) }));
    } catch (error) {
      setMessages((current) => [...current, { id: `error-${Date.now()}`, role: "error", content: error.message }]);
      notify(error.message, "error");
    } finally {
      setAsking(false);
    }
  }

  async function handleUpload(selectedFiles) {
    if (!selectedKb) return;

    const files = Array.from(selectedFiles || []);
    if (files.length === 0) return;

    if (files.length > 10) {
      setUploadResults(files.map((file) => ({
        originalName: file.name,
        status: "REJECTED",
        message: "A maximum of 10 PDFs can be uploaded at a time.",
      })));
      setKbTab("documents");
      notify("You can upload up to 10 PDFs at a time.", "error");
      return;
    }

    const validFiles = files.filter((file) =>
      file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
    );
    const invalidResults = files
      .filter((file) => !validFiles.includes(file))
      .map((file) => ({
        originalName: file.name,
        status: "REJECTED",
        message: "Only PDF files are allowed.",
      }));

    if (validFiles.length === 0) {
      setUploadResults(invalidResults);
      setKbTab("documents");
      notify("Please select PDF files only.", "error");
      return;
    }

    setKbTab("documents");
    setUploadResults(invalidResults);
    setUploading(true);

    try {
      const response = await uploadDocuments(selectedKb._id, validFiles);
      const uploadedResults = response.data?.documents || [];
      setUploadResults([...invalidResults, ...uploadedResults]);

      const hasIssues = invalidResults.length > 0 ||
        uploadedResults.some((item) => ["FAILED", "REJECTED", "DUPLICATE"].includes(item.status));
      notify(
        response.message || `${response.data?.successfulCount || 0} PDF(s) processed successfully.`,
        hasIssues || response.success === false ? "error" : "success"
      );

      await Promise.all([loadDocuments(selectedKb._id), refreshStats()]);
    } catch (error) {
      const errorData = error.payload?.data;
      let failedResults = [];

      if (Array.isArray(errorData?.documents)) {
        failedResults = errorData.documents;
      } else if (error.status === 409) {
        failedResults = validFiles.map((file) => ({
          originalName: file.name,
          status: "DUPLICATE",
          message: error.message,
        }));
      } else {
        failedResults = validFiles.map((file) => ({
          originalName: file.name,
          status: error.status === 413 || error.status === 400 ? "REJECTED" : "FAILED",
          message: error.message || "Unable to upload this PDF.",
        }));
      }

      setUploadResults([...invalidResults, ...failedResults]);
      notify(error.message, "error");
      await loadDocuments(selectedKb._id);
    } finally {
      setUploading(false);
    }
  }

  function openModal(type, knowledgeBase = null) { setModal({ type, knowledgeBase }); }

  async function submitModal(payload) {
    if (!modal) return;
    setModalBusy(true);
    try {
      if (modal.type === "create") {
        const response = await createKnowledgeBase(payload);
        const created = response.data.knowledgeBase;
        const items = await refreshKnowledgeBases();
        await refreshStats(items);
        setModal(null);
        await selectKnowledgeBase(created);
        notify("Knowledge base created.");
      } else if (modal.type === "edit") {
        const response = await updateKnowledgeBase(modal.knowledgeBase._id, payload);
        const updated = response.data.knowledgeBase;
        setKnowledgeBases((current) => current.map((kb) => kb._id === updated._id ? updated : kb));
        if (selectedKb?._id === updated._id) setSelectedKb(updated);
        setModal(null);
        notify("Knowledge base updated.");
      } else if (modal.type === "delete") {
        const id = modal.knowledgeBase._id;
        await deleteKnowledgeBase(id);
        const items = await refreshKnowledgeBases();
        await refreshStats(items);
        if (selectedKb?._id === id) {
          setSelectedKb(null); setDocuments([]); setConversations([]); setMessages([]); setActiveConversationId(null); setView("knowledge-bases");
        }
        setModal(null);
        notify("Knowledge base deleted.");
      }
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setModalBusy(false);
    }
  }

  const pageHeading = useMemo(() => {
    if (view === "dashboard") return ["Overview", "A clear view of your knowledge workspace"];
    if (view === "knowledge-bases") return ["Knowledge bases", "Your organized document library"];
    if (view === "knowledge-base") return [selectedKb?.name || "Knowledge base", "Manage documents and workspace settings"];
    return ["AI workspace", selectedKb?.name || "Choose a knowledge base"];
  }, [view, selectedKb]);

  if (auth.status === "checking") return <div className="app-loading"><span className="spinner spinner-large"/><span>Opening your workspace…</span></div>;
  if (auth.status !== "authenticated") return <><AuthScreen onAuthenticated={handleAuthenticated} initialError={auth.error}/><Toast toast={toast} onClose={() => setToast(null)}/></>;

  return <div className="app-shell">
    <AppSidebar user={auth.user} view={view} knowledgeBases={knowledgeBases} selectedKb={selectedKb} onNavigate={navigate} onSelectKnowledgeBase={selectKnowledgeBase} onNewKnowledgeBase={() => openModal("create")} onLogout={handleLogout} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)}/>
    <main className="app-main">
      {view !== "chat" && <Topbar title={pageHeading[0]} subtitle={pageHeading[1]} onMenu={() => setMobileOpen(true)} action={view === "knowledge-bases" ? <Button size="sm" onClick={() => openModal("create")}><Icon name="plus" size={15}/> New knowledge base</Button> : null}/>}
      {workspaceLoading && view === "dashboard" ? <div className="page-content"><div className="loading-row"><span className="spinner"/> Loading workspace…</div></div> : view === "dashboard" ? <DashboardView user={auth.user} knowledgeBases={knowledgeBases} stats={stats} loading={workspaceLoading} onCreate={() => openModal("create")} onOpenKb={(kb, action) => action ? openModal(action, kb) : selectKnowledgeBase(kb)} onGoKbs={() => navigate("knowledge-bases")} onGoChat={() => navigate("chat")}/> : view === "knowledge-bases" ? <KnowledgeBasesView knowledgeBases={knowledgeBases} stats={stats} onCreate={() => openModal("create")} onOpen={(kb) => selectKnowledgeBase(kb)} onEdit={(kb) => openModal("edit", kb)} onDelete={(kb) => openModal("delete", kb)}/> : view === "knowledge-base" && selectedKb ? <KnowledgeBaseView knowledgeBase={selectedKb} documents={documents} documentsLoading={documentsLoading} tab={kbTab} setTab={setKbTab} onUpload={handleUpload} uploading={uploading} uploadResults={uploadResults} onChat={() => navigate("chat")} onEdit={() => openModal("edit", selectedKb)} onDelete={() => openModal("delete", selectedKb)}/> : view === "chat" && selectedKb ? <ChatView knowledgeBase={selectedKb} conversations={conversations} conversationsLoading={conversationsLoading} messages={messages} activeConversationId={activeConversationId} threadLoading={threadLoading} asking={asking} onSelectConversation={openConversation} onNewChat={() => { startNewChat(); }} onSend={sendQuestion} onMenu={() => setMobileOpen(true)}/> : <div className="page-content"><EmptyState icon="database" title="Choose a knowledge base" description="Create a knowledge base or select one from the sidebar before starting a conversation." action={<Button onClick={() => navigate("knowledge-bases")}><Icon name="database" size={16}/> Browse knowledge bases</Button>}/></div>}
    </main>
    <Toast toast={toast} onClose={() => setToast(null)}/>
    <Modal key={modal ? `${modal.type}-${modal.knowledgeBase?._id || "new"}` : "none"} modal={modal} onClose={() => setModal(null)} onSubmit={submitModal} busy={modalBusy}/>
  </div>;
}
