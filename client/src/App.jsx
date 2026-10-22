import { useEffect, useState } from 'react';
import { api, getToken, setToken } from './api/client.js';
import AuthPage from './pages/AuthPage.jsx';
import ChatPage from './pages/ChatPage.jsx';
import DocumentsPanel from './components/DocumentsPanel.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken());
  const [tab, setTab] = useState('chat');

  useEffect(() => {
    if (!getToken()) return;
    api.me()
      .then(({ user }) => setUser(user))
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  const onAuth = ({ token, user }) => {
    setToken(token);
    setUser(user);
  };
  const logout = () => {
    setToken(null);
    setUser(null);
  };

  if (loading) return <div className="center muted">Loading…</div>;
  if (!user) return <AuthPage onAuth={onAuth} />;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo">◆</span> {user.company.name} <span className="muted">Knowledge Assistant</span>
        </div>
        <nav className="tabs">
          <button className={tab === 'chat' ? 'active' : ''} onClick={() => setTab('chat')}>Ask</button>
          <button className={tab === 'docs' ? 'active' : ''} onClick={() => setTab('docs')}>Documents</button>
        </nav>
        <div className="user">
          <span>{user.name}</span>
          <span className={`badge ${user.role}`}>{user.role}</span>
          <button className="link" onClick={logout}>Log out</button>
        </div>
      </header>
      <main className="main">
        {tab === 'chat' ? <ChatPage /> : <DocumentsPanel isAdmin={user.role === 'admin'} />}
      </main>
    </div>
  );
}
