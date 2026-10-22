// The RAG pipeline: ingest (extract -> chunk -> embed -> store) and
// answer (embed question -> retrieve -> filter -> grounded generation).
import { config } from '../config.js';
import { extractText } from './loader.js';
import { chunkText } from './chunker.js';
import { embed, embedOne } from './embedder.js';
import { addChunks, deleteByDocId, search } from './vectorStore.js';
import { generateAnswer, NOT_FOUND } from './llm.js';

export async function ingestFile({ collectionName, docId, filePath, buffer }) {
  const text = await extractText(buffer, filePath);
  // prefix each chunk with its file path so retrieval can match on file names too
  const chunks = chunkText(text, config.rag);
  if (!chunks.length) throw new Error('No extractable text in file');

  const embeddings = await embed(chunks.map((c) => `${filePath}\n${c}`));
  await deleteByDocId(collectionName, docId); // re-upload replaces old chunks
  await addChunks(collectionName, {
    ids: chunks.map((_, i) => `${docId}_${i}`),
    embeddings,
    documents: chunks,
    metadatas: chunks.map((_, i) => ({ docId, path: filePath, chunkIndex: i })),
  });
  return chunks.length;
}

export async function removeFile(collectionName, docId) {
  await deleteByDocId(collectionName, docId);
}

export async function answerQuestion({ collectionName, question, history = [] }) {
  const qEmbedding = await embedOne(question);
  const hits = await search(collectionName, qEmbedding, config.rag.topK);
  const relevant = hits.filter((h) => h.score >= config.rag.minSimilarity);

  // Hard guard: nothing relevant retrieved -> never call the LLM, so it cannot invent an answer.
  if (!relevant.length) {
    return { answer: NOT_FOUND, grounded: false, sources: [] };
  }

  const answer = await generateAnswer(question, relevant, history);
  const grounded = !answer.startsWith(NOT_FOUND);
  return {
    answer,
    grounded,
    sources: grounded
      ? relevant.map((h) => ({
          path: h.metadata.path,
          chunkIndex: h.metadata.chunkIndex,
          score: Number(h.score.toFixed(3)),
          excerpt: h.text.slice(0, 400),
        }))
      : [],
  };
}
