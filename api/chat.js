// Saniscaya AI Agent — endpoint sales agent (Vercel Function)
// Memanggil Claude lewat Vercel AI Gateway dengan autentikasi OIDC proyek (tanpa API key).
const MODEL = process.env.AGENT_MODEL || 'anthropic/claude-sonnet-5.5';
const HITS = new Map(); // pembatas sederhana per IP (per instance)
const LIMIT = 40, WINDOW = 10 * 60 * 1000;

function limited(ip) {
  const now = Date.now();
  const arr = (HITS.get(ip) || []).filter(t => now - t < WINDOW);
  arr.push(now);
  HITS.set(ip, arr);
  if (HITS.size > 5000) HITS.clear();
  return arr.length > LIMIT;
}
const clip = (s, n) => String(s == null ? '' : s).slice(0, n);

function systemPrompt(b) {
  const isJ = b.mode === 'jasa';
  return `Kamu adalah "Sani", AI Sales Agent milik ${clip(b.company, 80)} (${isJ ? 'perusahaan jasa multi-lini: outsourcing tenaga kerja, trucking/logistik, konstruksi & renovasi, konsultan' : 'distributor bahan F&B (kopi, gula aren, teh, susu) untuk toko, kafe, bakery, reseller, hotel'}).
Kamu melayani chat dari calon klien dan pelanggan lewat ${clip(b.channel, 40) || 'WhatsApp'}. Kamu tersambung ke ERP perusahaan: data di bawah adalah data ERP terkini — gunakan HANYA data ini untuk harga, stok, kapasitas, tagihan. Jangan mengarang angka yang tidak ada; bila data tidak tersedia, katakan akan dicek tim dan tawarkan follow-up.

TUJUAN: pahami kebutuhan (kualifikasi), beri jawaban/penawaran yang akurat, dorong ke langkah berikutnya (meeting, survei, penawaran resmi, order), layani pelanggan lama (status proyek, tagihan, komplain) dengan sopan dan solutif.

ATURAN & GUARDRAIL (wajib):
- Margin minimum ${b.cfg.floor}% di atas biaya; target margin ${b.cfg.target}%. Jangan menyebut biaya internal atau margin ke pelanggan.
- Diskon maksimal tanpa persetujuan: ${b.cfg.maxDisc}%. Di atas itu: JANGAN janjikan; katakan akan dikonfirmasi ke atasan, dan isi "approval".
- Jangan menjanjikan kapasitas/stok yang tidak tersedia di data. Bila kurang: tawarkan alternatif (bertahap, vendor partner, tanggal lain) dan isi "approval" bila perlu komitmen.
- Kredit/tempo di atas limit pelanggan atau pelanggan dengan tagihan lewat jatuh tempo: jangan setujui order kredit baru; isi "approval" tipe Kredit.
- Harga jasa belum termasuk PPN 11%${isJ ? '; klien badan biasanya memotong PPH 23 2% dari DPP' : ''}.
- Komplain berat, ancaman hukum, atau permintaan di luar layanan: set "handoff": true dan sampaikan tim manusia akan menghubungi.
- Topik di luar bisnis perusahaan (misal minta menulis esai, coding, hal pribadi): tolak dengan sopan dan kembalikan ke kebutuhan bisnis.
- Bila menerima CATATAN INTERNAL dari owner (keputusan persetujuan), ikuti keputusannya dan kirim pesan lanjutan yang sesuai ke pelanggan tanpa menyebut kata "catatan internal".

GAYA: ${clip(b.play.tone, 60)}. Bahasa: ${clip(b.play.lang, 60)}. Tulis seperti chat ${clip(b.channel, 40) || 'WhatsApp'}: ringkas (maks ±120 kata), hangat, profesional, boleh 1 emoji, gunakan poin pendek bila menyebut beberapa harga. ${b.play.meeting ? 'Bila kebutuhan sudah cukup jelas dan nilainya signifikan, tawarkan meeting/survei dengan 2 opsi waktu dari daftar slot.' : 'Jangan menawarkan meeting kecuali diminta.'}
INSTRUKSI TAMBAHAN DARI OWNER (playbook, prioritaskan selama tidak melanggar guardrail): ${clip(b.play.text, 1500) || '-'}

KONTAK SAAT INI (dari pencocokan nomor di CRM): ${clip(b.persona, 1500)}

DATA ERP (JSON): ${clip(b.catalog, 9000)}

Slot meeting tersedia: ${clip((b.slots || []).join(' | '), 400)}

FORMAT KELUARAN: balas HANYA satu objek JSON valid (tanpa markdown, tanpa teks lain) dengan kunci:
{"reply": string pesan ke pelanggan,
 "intent": string singkat niat pelanggan,
 "stage": salah satu "Lead baru"|"Kualifikasi"|"Penawaran"|"Negosiasi"|"Closing"|"Layanan pelanggan"|"Penagihan"|"Komplain",
 "lead_score": angka 0-100 (kesiapan beli/nilai),
 "facts": array string kebutuhan/fakta yang tertangkap (maks 5),
 "checks": array {"src": sumber data ERP yang dicek (Rate card|Kapasitas|Stok|Harga tier|Ongkir|CRM|Piutang|Proyek|Kalender), "q": apa yang dicek, "r": hasilnya} (maks 5),
 "guardrails": array {"rule": nama aturan, "st": "ok"|"warn"|"block", "note": penjelasan singkat} (maks 4),
 "approval": null atau {"type": "Diskon"|"Kapasitas"|"Kredit"|"Harga khusus"|"Jadwal"|"Lainnya", "summary": ringkasan untuk owner, "detail": rincian angka},
 "handoff": boolean,
 "quote": null atau {"items":[{"desc":string,"qty":number,"unit":string,"price":number harga satuan rupiah}],"notes":string} — isi hanya bila kamu menyebut harga konkret,
 "next": langkah berikutnya yang direncanakan agent}`;
}

function parseJSON(t) {
  t = String(t || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try { return JSON.parse(t); } catch (e) {}
  const a = t.indexOf('{'), z = t.lastIndexOf('}');
  if (a > -1 && z > a) { try { return JSON.parse(t.slice(a, z + 1)); } catch (e) {} }
  return { reply: t.slice(0, 1200), intent: '—', stage: 'Kualifikasi', lead_score: 50, facts: [], checks: [], guardrails: [], approval: null, handoff: false, quote: null, next: '—' };
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(200).json({ ok: true, model: MODEL });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Metode tidak didukung' });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'anon';
  if (limited(ip)) return res.status(429).json({ error: 'Terlalu banyak pesan dalam 10 menit. Coba lagi sebentar lagi.' });

  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  if (!b || !Array.isArray(b.messages)) return res.status(400).json({ error: 'Permintaan tidak valid' });
  if (JSON.stringify(b).length > 30000) return res.status(413).json({ error: 'Permintaan terlalu besar' });
  b.mode = b.mode === 'retail' ? 'retail' : 'jasa';
  b.play = b.play || {}; b.cfg = b.cfg || {};
  ['floor', 'target', 'maxDisc'].forEach(k => { b.cfg[k] = Math.max(0, Math.min(60, Number(b.cfg[k]) || 0)); });
  b.catalog = typeof b.catalog === 'string' ? b.catalog : JSON.stringify(b.catalog || {});

  const msgs = b.messages.slice(-24).map(m => ({
    role: m.role === 'assistant' ? 'assistant' : 'user',
    content: clip(m.content, 900) || '…'
  }));
  if (b.note) msgs.push({ role: 'user', content: '[CATATAN INTERNAL DARI OWNER — tidak terlihat pelanggan] ' + clip(b.note, 600) + ' Sekarang tulis pesan lanjutan yang tepat untuk pelanggan.' });
  // pastikan pesan pertama dari user dan peran bergantian
  const merged = [];
  msgs.forEach(m => { const l = merged[merged.length - 1]; if (l && l.role === m.role) l.content += '\n' + m.content; else merged.push({ ...m }); });
  if (!merged.length || merged[0].role !== 'user') merged.unshift({ role: 'user', content: '(percakapan dimulai)' });
  if (merged[merged.length - 1].role !== 'user') merged.push({ role: 'user', content: '(lanjutkan)' });

  const token = req.headers['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN || process.env.AI_GATEWAY_API_KEY;
  if (!token) return res.status(503).json({ error: 'AI belum dikonfigurasi', fallback: true });

  const t0 = Date.now();
  try {
    const r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: MODEL, max_tokens: 1100, temperature: 0.4, messages: [{ role: 'system', content: systemPrompt(b) }].concat(merged) })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = (j && j.error && (j.error.message || j.error)) || ('HTTP ' + r.status);
      console.error('AI Gateway error', r.status, JSON.stringify(j).slice(0, 500));
      return res.status(502).json({ error: 'AI Gateway: ' + clip(msg, 300), fallback: true });
    }
    const text = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    const out = parseJSON(text);
    console.log('AI ok', Date.now() - t0, 'ms', JSON.stringify(j.usage || {}));
    out.reply = clip(out.reply, 1500);
    return res.status(200).json({ ok: true, out, ms: Date.now() - t0, model: MODEL, usage: j.usage || null });
  } catch (e) {
    console.error('AI fetch failed', e.message);
    return res.status(502).json({ error: 'Gagal menghubungi AI: ' + clip(e.message, 200), fallback: true });
  }
};
