import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';

const fmtSize = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.ceil((b || 0) / 1e3)} KB`);
const BATCH = 20; // files per request, keeps each upload request small

export default function DocumentsPanel({ isAdmin }) {
  const [docs, setDocs] = useState([]);
  const [supported, setSupported] = useState([]);
  const [progress, setProgress] = useState(null);
  const [log, setLog] = useState([]);
  const [error, setError] = useState('');
  const fileRef = useRef(null);
  const folderRef = useRef(null);

  const load = () =>
    api.listDocuments().then(({ documents, supported }) => {
      setDocs(documents);
      setSupported(supported);
    }).catch((e) => setError(e.message));

  useEffect(() => { load(); }, []);

  const upload = async (fileList) => {
    const all = Array.from(fileList || []);
    const files = all.filter((f) => supported.some((ext) => f.name.toLowerCase().endsWith(ext)));
    if (!files.length) return setError('No supported files selected.');
    setError('');
    setLog([]);
    setProgress({ done: 0, total: files.length, skipped: all.length - files.length });
    for (let i = 0; i < files.length; i += BATCH) {
      try {
        const { results } = await api.uploadFiles(files.slice(i, i + BATCH));
        setLog((l) => [...l, ...results]);
      } catch (e) {
        setLog((l) => [...l, { path: `batch ${i / BATCH + 1}`, status: 'failed', error: e.message }]);
      }
      setProgress((p) => ({ ...p, done: Math.min(i + BATCH, files.length) }));
    }
    await load();
    if (fileRef.current) fileRef.current.value = '';
    if (folderRef.current) folderRef.current.value = '';
  };

  const remove = async (d) => {
    if (!confirm(`Remove "${d.path}" from the knowledge base?`)) return;
    await api.deleteDocument(d._id);
    load();
  };

  const uploading = progress && progress.done < progress.total;

  return (
    <div className="docs">
      {isAdmin ? (
        <div
          className="card dropzone"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files); }}
        >
          <h3>Add company files</h3>
          <p className="muted">Upload individual files or a whole folder. Folder structure is kept.</p>
          <div className="row">
            <button className="primary" disabled={uploading} onClick={() => folderRef.current.click()}>Upload folder</button>
            <button disabled={uploading} onClick={() => fileRef.current.click()}>Upload files</button>
          </div>
          <input ref={folderRef} type="file" hidden webkitdirectory="" directory="" multiple onChange={(e) => upload(e.target.files)} />
          <input ref={fileRef} type="file" hidden multiple accept={supported.join(',')} onChange={(e) => upload(e.target.files)} />
          <small className="muted">Supported: {supported.join(' ')}</small>
          {progress && (
            <div className="progress">
              <div className="bar"><div style={{ width: `${(progress.done / progress.total) * 100}%` }} /></div>
              <span>
                {progress.done}/{progress.total} processed
                {progress.skipped ? ` · ${progress.skipped} unsupported skipped` : ''}
              </span>
            </div>
          )}
          {log.some((r) => r.status !== 'ready') && (
            <ul className="log">
              {log.filter((r) => r.status !== 'ready').map((r, i) => (
                <li key={i} className="error-text">{r.path}: {r.error}</li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="card muted">Only company admins can upload documents. You can ask questions about the files below.</div>
      )}
      {error && <div className="error">{error}</div>}

      <div className="card">
        <h3>Knowledge base ({docs.length} files, {docs.reduce((n, d) => n + (d.chunkCount || 0), 0)} chunks)</h3>
        {!docs.length ? (
          <p className="muted">No documents yet.</p>
        ) : (
          <table>
            <thead><tr><th>File</th><th>Size</th><th>Chunks</th><th>Status</th>{isAdmin && <th />}</tr></thead>
            <tbody>
              {docs.map((d) => (
                <tr key={d._id}>
                  <td className="path">{d.path}</td>
                  <td>{fmtSize(d.size)}</td>
                  <td>{d.chunkCount}</td>
                  <td><span className={`status ${d.status}`} title={d.error || ''}>{d.status}</span></td>
                  {isAdmin && <td><button className="link danger" onClick={() => remove(d)}>Remove</button></td>}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
