// Turns an uploaded file (Buffer) into plain text.
import path from 'node:path';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';

const TEXT_EXT = new Set([
  '.txt', '.md', '.markdown', '.csv', '.tsv', '.json', '.yaml', '.yml', '.xml', '.log',
  '.ini', '.cfg', '.conf', '.env.example', '.js', '.ts', '.jsx', '.tsx', '.py', '.java',
  '.go', '.rb', '.php', '.cs', '.c', '.cpp', '.h', '.sql', '.sh', '.rst', '.tex',
]);
const HTML_EXT = new Set(['.html', '.htm']);

export const SUPPORTED_EXTENSIONS = ['.pdf', '.docx', ...HTML_EXT, ...TEXT_EXT];

export function isSupported(filePath) {
  return SUPPORTED_EXTENSIONS.includes(path.extname(filePath).toLowerCase());
}

function stripHtml(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<(br|\/p|\/div|\/h\d|\/li|\/tr)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export async function extractText(buffer, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.pdf') {
    const parser = new PDFParse({ data: new Uint8Array(buffer) });
    try {
      const result = await parser.getText();
      return result.text;
    } finally {
      await parser.destroy();
    }
  }
  if (ext === '.docx') {
    const { value } = await mammoth.extractRawText({ buffer });
    return value;
  }
  if (HTML_EXT.has(ext)) return stripHtml(buffer.toString('utf8'));
  if (TEXT_EXT.has(ext)) return buffer.toString('utf8');
  throw new Error(`Unsupported file type: ${ext || '(none)'}`);
}
