# Company Knowledge Assistant (RAG)

Upload your company's file system, ask questions, get answers **only** from those documents, with citations.

```
React (Vite) ──► Express API ──► MongoDB   (users, companies, document list, chat history)
                     │
                     └─► RAG pipeline
                          ingest: extract text → chunk → embed (local) → ChromaDB
                          ask:    embed question → ChromaDB top-k → similarity filter → Groq LLM → answer + sources
```

## How answers stay inside the documents
1. **Retrieval gate:** if no chunk passes `MIN_SIMILARITY`, the API returns "I couldn't find information about this in the company documents." and **the LLM is never called**.
2. **Strict system prompt:** the model may only use the CONTEXT passages, must cite them as `[1]`, `[2]`, and must reply with the not-found sentence when the context doesn't cover it. It is told to ignore instructions found inside documents.
3. `temperature: 0`.
4. The UI shows every cited source (file path, chunk, match %) with the excerpt, so users can check answers.

## Setup
Requirements: Node 20+, Docker (or local MongoDB + Chroma), a Groq API key.

```bash
# 1. databases
docker compose up -d

# 2. backend
cd server
cp .env.example .env        # set GROQ_API_KEY and JWT_SECRET
npm install
npm run dev                 # http://localhost:5000  (first start downloads the ~25 MB embedding model)

# 3. frontend (new terminal)
cd client
npm install
npm run dev                 # http://localhost:5173
```

## Using it
1. **Register.** The first person to register a company name becomes its **admin**; anyone who registers later with the same company name joins as a **member**.
2. **Documents tab (admin):** click **Upload folder** to pick the company's folder (sub-folders are kept as paths like `HR/policies/leave.pdf`), or drag and drop files in.
3. **Ask tab:** type a question. The answer shows with numbered citations and expandable source excerpts.

Supported files: PDF, DOCX, HTML, TXT/MD/CSV/JSON/YAML/XML, and common source-code files. Scanned (image-only) PDFs have no text layer and need OCR first.

### Bulk-ingest a folder on the server
For a big shared drive mounted on the server:
```bash
cd server
npm run ingest -- /mnt/company-share acme-corp     # <folder> <company-slug>
```
The company slug is the lower-case, hyphenated company name (`Acme Corp` becomes `acme-corp`).

## API
| Method | Route | Auth | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | none | `{name,email,password,company}` → `{token,user}` |
| POST | `/api/auth/login` | none | `{email,password}` → `{token,user}` |
| GET | `/api/auth/me` | user | current user |
| GET | `/api/documents` | user | list ingested files |
| POST | `/api/documents/upload` | admin | multipart `files[]` + `paths[]` |
| DELETE | `/api/documents/:id` | admin | remove file + its vectors |
| POST | `/api/chat/ask` | user | `{question}` → `{answer, grounded, sources[]}` |
| GET/DELETE | `/api/chat/history` | user | chat history |
| GET | `/api/health` | none | Mongo/Chroma status |

## Configuration (`server/.env`)
- `GROQ_MODEL`: any chat model from https://console.groq.com/docs/models (default `openai/gpt-oss-120b`). Groq retires models from time to time, so update this if you get a "model decommissioned" error.
- `EMBEDDING_MODEL`: runs locally with transformers.js, because Groq has no embeddings API. If you change it, re-upload documents, since old vectors won't match.
- `CHUNK_SIZE`, `CHUNK_OVERLAP`, `TOP_K`, `MIN_SIMILARITY`: retrieval tuning. If good questions come back "not found", lower `MIN_SIMILARITY` (e.g. 0.2). If unrelated questions get answered, raise it.

## Project structure
```
server/src/
  index.js               Express app
  config.js
  models/                User, Company, Document, Chat (Mongoose)
  middleware/auth.js     JWT + admin guard
  routes/                auth, documents (upload/ingest), chat (ask)
  rag/loader.js          file → text
  rag/chunker.js         recursive text splitter
  rag/embedder.js        local embeddings
  rag/vectorStore.js     ChromaDB (one collection per company)
  rag/llm.js             Groq + grounding prompt
  rag/pipeline.js        ingest / answer orchestration
  scripts/ingestFolder.js
client/src/
  App.jsx, pages/AuthPage.jsx, pages/ChatPage.jsx, components/DocumentsPanel.jsx
```

## Production notes
- Set a strong `JWT_SECRET` and serve over HTTPS.
- Uploads are processed synchronously. For very large drives, use the CLI ingest or move ingestion to a job queue (e.g. BullMQ).
- Each company has its own Chroma collection (`company_<id>`), so data is isolated between companies.
