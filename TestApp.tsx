import { useEffect, useMemo, useRef, useState } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { AddRegular, ArrowRightRegular, CalendarRegular, DocumentBulletListRegular, SearchRegular } from '@fluentui/react-icons'
import './App.css'
import { AppShell } from './components/AppShell'
import { sampleActivities, sampleDocuments } from './data/sampleData'
import type { DocumentRecord, DocumentStatus } from './types'
import { isDataverseConfigured } from './services/auth/config'
import { fetchDataverseRecords } from './services/dataverse/client'

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(`${value}T12:00:00`))
}

function StatusBadge({ status }: { status: DocumentStatus }) {
  const tone = status === 'Overdue' ? 'danger' : status === 'Approved' ? 'success' : status === 'Draft' ? 'neutral' : 'primary'
  return <span className={`badge badge--${tone}`}><i />{status}</span>
}

function DocumentTable({ documents }: { documents: DocumentRecord[] }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Document</th><th>Owner</th><th>Category</th><th>Deadline</th><th>Status</th></tr></thead>
        <tbody>{documents.map((doc) => (
          <tr key={doc.id}>
            <td><Link className="document-link" to={`/documents/${doc.id}`}>{doc.title}</Link><span className="subtitle">Updated Dec 7</span></td>
            <td><span className="owner"><span className="avatar avatar--small">{doc.ownerInitials}</span>{doc.owner}</span></td>
            <td>{doc.category}</td><td>{formatDate(doc.dueDate)}</td><td><StatusBadge status={doc.status} /></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}

function SetupDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [connectionState, setConnectionState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [connectionMessage, setConnectionMessage] = useState('')
  const connectionInProgress = useRef(false)

  async function connect() {
    if (connectionInProgress.current) return
    connectionInProgress.current = true
    setConnectionState('loading')
    setConnectionMessage('')
    try {
      const records = await fetchDataverseRecords()
      setConnectionState('success')
      setConnectionMessage(`Connected. Retrieved ${records.length} record(s) from cr69c_test.`)
    } catch (error) {
      setConnectionState('error')
      setConnectionMessage(error instanceof Error ? error.message : 'Dataverse connection failed.')
    } finally {
      connectionInProgress.current = false
    }
  }

  if (!open) return null
  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="dialog" role="dialog" aria-modal="true" aria-labelledby="setup-title" onMouseDown={(event) => event.stopPropagation()}>
        <span className="eyebrow">Configuration</span>
        <h2 id="setup-title">Connect Microsoft Power Apps Dataverse</h2>
        <p>This SPA uses delegated Microsoft sign-in. The configured values are loaded from <code>.env.local</code>.</p>
        <dl><div><dt>Dataverse URL</dt><dd>VITE_DATAVERSE_ENVIRONMENT_URL</dd></div><div><dt>Dataverse table</dt><dd>VITE_DATAVERSE_TABLE_LOGICAL_NAME</dd></div><div><dt>Entra tenant</dt><dd>VITE_ENTRA_TENANT_ID</dd></div><div><dt>SPA application</dt><dd>VITE_ENTRA_CLIENT_ID</dd></div><div><dt>Redirect URI</dt><dd>VITE_ENTRA_REDIRECT_URI</dd></div></dl>
        {isDataverseConfigured && <button type="button" className="button button--primary" disabled={connectionState === 'loading'} onClick={connect}>{connectionState === 'loading' ? 'Connecting...' : 'Connect to Dataverse'}</button>}
        {connectionMessage && <p role="status">{connectionMessage}</p>}
        <div className="dialog-actions"><button type="button" className="button button--secondary" onClick={onClose}>Close</button></div>
      </section>
    </div>
  )
}

function AddDocumentDialog({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (doc: DocumentRecord) => void }) {
  if (!open) return null
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const title = String(form.get('title') ?? '').trim()
    if (!title) return
    const owner = String(form.get('owner'))
    onAdd({ id: `doc-${Date.now()}`, title, owner, ownerInitials: owner.split(' ').map((part) => part[0]).join('').slice(0, 2), category: String(form.get('category')) as DocumentRecord['category'], dueDate: String(form.get('dueDate')), status: 'Draft', updatedAt: new Date().toISOString() })
  }
  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={onClose}>
      <form className="dialog" role="dialog" aria-modal="true" aria-labelledby="add-title" onSubmit={submit} onMouseDown={(event) => event.stopPropagation()}>
        <span className="eyebrow">Document metadata</span><h2 id="add-title">Add document</h2>
        <label>Document title<input name="title" required placeholder="e.g. 2027 Service Agreement" /></label>
        <div className="form-grid"><label>Owner<input name="owner" required defaultValue="Carl Tamondong
        " /></label><label>Category<select name="category"><option>Contract</option><option>Compliance</option><option>Policy</option><option>Finance</option></select></label></div>
        <label>Deadline<input name="dueDate" type="date" required defaultValue="2026-12-31" /></label>
        <p className="form-note">No file is uploaded. This metadata-only record is stored locally until Dataverse is configured.</p>
        <div className="dialog-actions"><button type="button" className="button button--secondary" onClick={onClose}>Cancel</button><button type="submit" className="button button--primary">Add document</button></div>
      </form>
    </div>
  )
}

function Dashboard({ documents, openAdd }: { documents: DocumentRecord[]; openAdd: () => void }) {
  const dueSoon = documents.filter((doc) => doc.status !== 'Approved').length
  const overdue = documents.filter((doc) => doc.status === 'Overdue').length
  return (
    <>
      <div className="page-heading"><div><span className="eyebrow">Tuesday, December 9</span><h1>Good morning, Carl</h1><p>Your document workload at a glance.</p></div><button className="button button--primary" onClick={openAdd}><AddRegular />Add document</button></div>
      <div className="kpi-grid">
        <article className="kpi"><span>All documents</span><strong>{documents.length}</strong><small>Across {new Set(documents.map((doc) => doc.category)).size} categories</small></article>
        <article className="kpi"><span>In review</span><strong>{documents.filter((doc) => doc.status === 'In Review').length}</strong><small>Needs an update</small></article>
        <article className="kpi"><span>Due this week</span><strong>{dueSoon}</strong><small className="danger-text">Review upcoming deadlines</small></article>
        <article className="kpi"><span>Overdue</span><strong>{overdue}</strong><small>Assigned across the workspace</small></article>
      </div>
      <section><div className="section-title"><h2><DocumentBulletListRegular />Priority documents</h2><Link to="/documents">View all documents <ArrowRightRegular /></Link></div><DocumentTable documents={documents.slice(0, 3)} /></section>
      <div className="two-column">
        <section className="card"><div className="section-title"><h2>Recent activity</h2><Link to="/activity">Open history</Link></div>{sampleActivities.slice(0, 2).map((activity) => <div className="activity-row" key={activity.id}><span className="avatar">{activity.initials}</span><div><strong>{activity.actor}</strong> {activity.summary} <b>{activity.documentTitle}</b></div><time>Today</time></div>)}</section>
        <section className="card"><div className="section-title"><h2><CalendarRegular />Upcoming deadlines</h2></div>{documents.slice(0, 3).map((doc) => <div className="deadline-row" key={doc.id}><span>{doc.title}</span><b>{formatDate(doc.dueDate)}</b></div>)}</section>
      </div>
    </>
  )
}

function Documents({ documents, openAdd }: { documents: DocumentRecord[]; openAdd: () => void }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('All')
  const [category, setCategory] = useState('All')
  const filtered = useMemo(() => documents.filter((doc) => `${doc.title} ${doc.owner}`.toLowerCase().includes(query.toLowerCase()) && (status === 'All' || doc.status === status) && (category === 'All' || doc.category === category)), [documents, query, status, category])
  return (
    <>
      <div className="page-heading"><div><span className="eyebrow">Document register</span><h1>Documents</h1><p>Manage ownership, status, categories, and deadlines.</p></div><button className="button button--primary" onClick={openAdd}><AddRegular />Add document</button></div>
      <div className="filters"><label className="search-field"><SearchRegular /><input aria-label="Search documents" placeholder="Search documents" value={query} onChange={(event) => setQuery(event.target.value)} /></label><select aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value)}><option>All</option><option>Draft</option><option>In Review</option><option>Approved</option><option>Overdue</option></select><select aria-label="Filter by category" value={category} onChange={(event) => setCategory(event.target.value)}><option>All</option><option>Contract</option><option>Compliance</option><option>Policy</option><option>Finance</option></select><button className="button button--secondary" onClick={() => { setQuery(''); setStatus('All'); setCategory('All') }}>Clear</button></div>
      <div className="tabs"><button className="active">All documents · {documents.length}</button><button>My documents · 1</button><button>Due soon · 3</button></div>
      <section><div className="section-title"><h2><DocumentBulletListRegular />Matching documents</h2><span>{filtered.length} of {documents.length} records</span></div>{filtered.length ? <DocumentTable documents={filtered} /> : <div className="empty"><SearchRegular /><h3>No documents match</h3><p>Try a broader title or clear one of the filters.</p></div>}</section>
    </>
  )
}

function DocumentDetail({ documents }: { documents: DocumentRecord[] }) {
  const { documentId } = useParams()
  const navigate = useNavigate()
  const document = documents.find((item) => item.id === documentId)
  if (!document) return <Navigate to="/documents" replace />
  return (
    <>
      <button className="back-button" onClick={() => navigate('/documents')}>← Back to documents</button>
      <div className="detail-card"><div className="detail-heading"><span className="eyebrow">{document.category}</span><h1>{document.title}</h1><StatusBadge status={document.status} /></div><dl className="detail-grid"><div><dt>Owner</dt><dd><span className="owner"><span className="avatar avatar--small">{document.ownerInitials}</span>{document.owner}</span></dd></div><div><dt>Deadline</dt><dd>{formatDate(document.dueDate)}</dd></div><div><dt>Status</dt><dd>{document.status}</dd></div><div><dt>Source</dt><dd>{isDataverseConfigured ? 'Dataverse' : 'Local sample data'}</dd></div></dl></div>
    </>
  )
}

function Activity() {
  return (
    <>
      <div className="page-heading"><div><span className="eyebrow">Audit trail</span><h1>Activity History</h1><p>A clear timeline of changes to document records.</p></div><Link className="button button--secondary" to="/documents"><DocumentBulletListRegular />Browse documents</Link></div>
      <section className="card activity-card"><div className="section-title"><h2>Recent changes</h2><span>December 9, 2026</span></div>{sampleActivities.map((activity) => <div className="activity-row" key={activity.id}><span className="avatar">{activity.initials}</span><div><strong>{activity.actor}</strong> {activity.summary}<b>{activity.documentTitle}</b><span className="subtitle">{activity.detail}</span></div><time>{activity.occurredAt.split('T')[1]?.slice(0, 5) ?? 'Recent'}</time></div>)}</section>
    </>
  )
}

function App() {
  const [documents, setDocuments] = useState(sampleDocuments)
  const [setupOpen, setSetupOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  useEffect(() => {
    const listener = () => setSetupOpen(true)
    window.addEventListener('open-setup', listener)
    return () => window.removeEventListener('open-setup', listener)
  }, [])
  return (
    <BrowserRouter>
      <SetupDialog open={setupOpen} onClose={() => setSetupOpen(false)} />
      <AddDocumentDialog open={addOpen} onClose={() => setAddOpen(false)} onAdd={(doc) => { setDocuments((current) => [doc, ...current]); setAddOpen(false) }} />
      <Routes><Route element={<AppShell />}><Route path="/" element={<Dashboard documents={documents} openAdd={() => setAddOpen(true)} />} /><Route path="/documents" element={<Documents documents={documents} openAdd={() => setAddOpen(true)} />} /><Route path="/documents/:documentId" element={<DocumentDetail documents={documents} />} /><Route path="/activity" element={<Activity />} /><Route path="*" element={<Navigate to="/" replace />} /></Route></Routes>
    </BrowserRouter>
  )
}

export default App
