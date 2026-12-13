# Saniscaya AI Agent — Demo

- `/` — landing page
- `/app/studio` — Sales Agent Studio (AI live via Vercel AI Gateway, fallback otomatis)
- `/app/leads`, `/app/inbox`, `/app/pipeline`, `/app/operasional`, `/app/sdm`, `/app/keuangan`, `/app/dokumen`, `/app/dashboard`, `/app/master`, `/app/setting`
- `?mode=jasa|retail` memilih DNA bisnis.

`api/chat.js` memanggil Claude lewat Vercel AI Gateway dengan OIDC proyek (tanpa API key). Semua data adalah data contoh fiktif.
