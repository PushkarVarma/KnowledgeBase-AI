import { getInitials } from "../../utils/format.js";
import { Icon } from "../common/UiComponents.jsx";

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

export { AppSidebar, Topbar };
