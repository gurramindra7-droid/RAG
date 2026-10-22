import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { api } from '../api/client.js';

function Sources({ sources }) {
  const [open, setOpen] = useState(null);
  if (!sources?.length) return null;
  return (
    <div className="sources">
      <div className="sources-title">Sources</div>
      {sources.map((s, i) => (
        <div key={i} className="source">
          <button className="source-head" onClick={() => setOpen(open === i ? null : i)}>
            <span className="cite">[{i + 1}]</span> {s.path}
            <span className="muted"> · chunk {s.chunkIndex} · {(s.score * 100).toFixed(0)}% match</span>
          </button>
          {open === i && <pre className="excerpt">{s.excerpt}…</pre>}
        </div>
      ))}
    </div>
  );
}

export default function ChatPage() {
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    api.history().then(({ chats }) => setMessages(chats)).catch(() => {});
  }, []);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy]);

  const ask = async (e) => {
    e.preventDefault();
    const q = question.trim();
    if (!q || busy) return;
    setError('');
    setBusy(true);
    setQuestion('');
    setMessages((m) => [...m, { _id: 'pending', question: q, pending: true }]);
    try {
      const res = await api.ask(q);
      setMessages((m) => [...m.filter((x) => x._id !== 'pending'), { _id: res.id, ...res }]);
    } catch (err) {
      setMessages((m) => m.filter((x) => x._id !== 'pending'));
      setQuestion(q);
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    await api.clearHistory();
    setMessages([]);
  };

  return (
    <div className="chat">
      <div className="messages">
        {!messages.length && (
          <div className="empty muted">
            <h2>Ask anything about your company documents</h2>
            <p>Answers are generated only from the uploaded files, with citations to the exact source.</p>
          </div>
        )}
        {messages.map((m) => (
          <div key={m._id} className="exchange">
            <div className="bubble user">{m.question}</div>
            <div className={`bubble bot ${m.grounded === false ? 'notfound' : ''}`}>
              {m.pending ? (
                <span className="typing">Searching documents<span>.</span><span>.</span><span>.</span></span>
              ) : (
                <>
                  <ReactMarkdown>{m.answer}</ReactMarkdown>
                  <Sources sources={m.sources} />
                </>
              )}
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      {error && <div className="error">{error}</div>}
      <form className="composer" onSubmit={ask}>
        <textarea
          rows={2}
          value={question}
          placeholder="e.g. How many days of paid leave do employees get?"
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) ask(e);
          }}
        />
        <div className="composer-actions">
          <button className="primary" disabled={busy || !question.trim()}>Ask</button>
          {!!messages.length && <button type="button" className="link" onClick={clear}>Clear history</button>}
        </div>
      </form>
    </div>
  );
}
