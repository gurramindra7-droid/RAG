// ChromaDB wrapper. We compute embeddings ourselves, so collections are created
// with embeddingFunction: null and cosine distance.
import { ChromaClient } from 'chromadb';
import { config } from '../config.js';

const client = new ChromaClient({
  host: config.chroma.host,
  port: config.chroma.port,
  ssl: config.chroma.ssl,
});

const cache = new Map();

export async function getCollection(name) {
  if (cache.has(name)) return cache.get(name);
  const col = await client.getOrCreateCollection({
    name,
    embeddingFunction: null,
    configuration: { hnsw: { space: 'cosine' } },
  });
  cache.set(name, col);
  return col;
}

export async function addChunks(collectionName, { ids, embeddings, documents, metadatas }) {
  const col = await getCollection(collectionName);
  const BATCH = 500;
  for (let i = 0; i < ids.length; i += BATCH) {
    await col.upsert({
      ids: ids.slice(i, i + BATCH),
      embeddings: embeddings.slice(i, i + BATCH),
      documents: documents.slice(i, i + BATCH),
      metadatas: metadatas.slice(i, i + BATCH),
    });
  }
}

export async function deleteByDocId(collectionName, docId) {
  const col = await getCollection(collectionName);
  await col.delete({ where: { docId } });
}

/** Returns [{ text, metadata, score }] with score = cosine similarity (1 = identical). */
export async function search(collectionName, queryEmbedding, k) {
  const col = await getCollection(collectionName);
  const res = await col.query({
    queryEmbeddings: [queryEmbedding],
    nResults: k,
    include: ['documents', 'metadatas', 'distances'],
  });
  const docs = res.documents?.[0] || [];
  return docs.map((text, i) => ({
    text,
    metadata: res.metadatas[0][i],
    score: 1 - res.distances[0][i],
  }));
}

export async function heartbeat() {
  return client.heartbeat();
}
