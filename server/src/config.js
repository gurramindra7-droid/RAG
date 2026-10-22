import 'dotenv/config';

const num = (v, d) => (v === undefined || v === '' ? d : Number(v));

export const config = {
  port: num(process.env.PORT, 5000),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/company_rag',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  chroma: {
    host: process.env.CHROMA_HOST || 'localhost',
    port: num(process.env.CHROMA_PORT, 8000),
    ssl: process.env.CHROMA_SSL === 'true',
  },
  groq: {
    apiKey: process.env.GROQ_API_KEY,
    model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
  },
  embeddingModel: process.env.EMBEDDING_MODEL || 'Xenova/all-MiniLM-L6-v2',
  rag: {
    chunkSize: num(process.env.CHUNK_SIZE, 1000),
    chunkOverlap: num(process.env.CHUNK_OVERLAP, 200),
    topK: num(process.env.TOP_K, 6),
    minSimilarity: num(process.env.MIN_SIMILARITY, 0.25),
  },
  maxFileMb: num(process.env.MAX_FILE_MB, 25),
};
