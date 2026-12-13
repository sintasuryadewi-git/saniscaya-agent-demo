// Mencatat error sisi browser ke runtime log Vercel (untuk diagnosis halaman blank).
const HITS = new Map();
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'anon';
  const n = (HITS.get(ip) || 0) + 1; HITS.set(ip, n); if (HITS.size > 2000) HITS.clear();
  if (n > 20) return res.status(204).end();
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = { raw: b }; } }
  const clip = s => String(s == null ? '' : s).slice(0, 600);
  console.error('CLIENT_ERROR', JSON.stringify({ msg: clip(b && b.msg), src: clip(b && b.src), line: b && b.line, col: b && b.col, stack: clip(b && b.stack), url: clip(b && b.url), ua: clip(req.headers['user-agent']), stage: clip(b && b.stage) }));
  return res.status(204).end();
};
