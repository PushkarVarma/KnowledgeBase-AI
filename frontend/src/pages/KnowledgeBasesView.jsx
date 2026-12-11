import { Button, EmptyState, Icon, KnowledgeBaseCard } from "../components/common/UiComponents.jsx";

function KnowledgeBasesView({ knowledgeBases, stats, onCreate, onOpen, onEdit, onDelete }) {
  return <div className="page-content"><div className="page-intro"><div><p className="eyebrow">YOUR LIBRARY</p><h1>Knowledge bases</h1><p>Organize documents by subject, project, or area of work.</p></div><Button onClick={onCreate}><Icon name="plus" size={16}/> New knowledge base</Button></div>
    {knowledgeBases.length === 0 ? <EmptyState icon="database" title="No knowledge bases yet" description="Create a knowledge base to give your documents a dedicated, searchable home." action={<Button onClick={onCreate}><Icon name="plus" size={16}/> Create knowledge base</Button>} /> : <div className="kb-grid">{knowledgeBases.map((kb) => <KnowledgeBaseCard key={kb._id} knowledgeBase={kb} documentsCount={stats.documentsByKb[kb._id] || 0} onOpen={() => onOpen(kb)} onEdit={() => onEdit(kb)} onDelete={() => onDelete(kb)} />)}</div>}
  </div>;
}

export default KnowledgeBasesView;
