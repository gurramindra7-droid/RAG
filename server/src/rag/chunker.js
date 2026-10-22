// Recursive character splitter: tries to break on paragraphs, then lines, then
// sentences, then words, so chunks stay semantically coherent.
const SEPARATORS = ['\n\n', '\n', '. ', ' ', ''];

function split(text, size, seps) {
  if (text.length <= size) return [text];
  const [sep, ...rest] = seps;
  if (sep === '') {
    const out = [];
    for (let i = 0; i < text.length; i += size) out.push(text.slice(i, i + size));
    return out;
  }
  const parts = text.split(sep);
  const pieces = [];
  for (const p of parts) {
    const piece = p + sep;
    if (piece.length > size) pieces.push(...split(piece, size, rest));
    else pieces.push(piece);
  }
  return pieces;
}

export function chunkText(text, { chunkSize = 1000, chunkOverlap = 200 } = {}) {
  const clean = text.replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (!clean) return [];

  const pieces = split(clean, chunkSize, SEPARATORS);
  const chunks = [];
  let current = '';
  for (const piece of pieces) {
    if ((current + piece).length > chunkSize && current) {
      chunks.push(current.trim());
      // carry the tail of the previous chunk forward as overlap
      current = current.slice(-chunkOverlap);
    }
    current += piece;
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks.filter((c) => c.length > 20);
}
