# Quiz Builder Accordion (Rapikan Dashboard Buat Kuis) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Halaman `/quizzes/create` menampilkan daftar soal ringkas (accordion satu-terbuka) tanpa menghilangkan kemampuan 6 tipe soal atau mengubah logika simpan/AI.

**Architecture:** Satu file presentasional. State baru `openQuestionIdx` (default 0) menentukan soal mana yang editor lengkapnya dirender; soal lain hanya baris ringkas (badge #N, chip tipe, potongan teks, chip waktu, chevron, tombol hapus sebagai elemen SIBLING — bukan bersarang di dalam tombol toggle). Semua handler lama tidak diubah logikanya kecuali penyesuaian indeks saat tambah/hapus/generate.

**Tech Stack:** Next.js App Router, React, Tailwind CSS (token `siqap-*`/`quiz-*`), lucide-react, framer-motion (tidak disentuh).

**Spec:** `docs/superpowers/specs/2026-12-10-quiz-builder-tidy-design.md`

## Global Constraints

- File yang boleh diubah: `apps/web/src/app/quizzes/create/page.tsx` (+ dokumen plan/spec ini). Halaman lain, API, kontrak, realtime: **tidak disentuh**.
- Teks UI Bahasa Indonesia; warna hanya token `siqap-*`/`quiz-*` (tanpa hex baru); tanpa dependensi baru.
- Keenam tipe soal tetap bisa dipilih dan diedit; tidak ada perubahan handler simpan/generate/AI selain penyesuaian indeks accordion.
- `apps/web` tidak punya harness test komponen (Vitest hanya realtime+shared) — verifikasi = gate (`check-types`, `lint`, `test`) + `build` + pengecekan struktur live. Menambah infra test komponen = dependensi baru, di luar cakupan.
- Deploy: push → Vercel auto-deploy. **Tanpa** deploy Render.

## Review Focus

1. **Indeks accordion saat hapus soal** — menghapus soal yang sedang terbuka harus membuka soal tetangga terdekat, bukan indeks kosong. (Langkah verifikasi: urutan add-3-soal → hapus tengah saat terbuka di Task 1 + cek manual live di Task 2.)
2. **Generate AI mengganti seluruh daftar** — `openQuestionIdx` lama bisa di luar rentang baru; wajib reset ke 0. (Langkah: patch `setQuestions(generated)` + cek live Task 2.)
3. **Soal tanpa teks** — baris ringkas menampilkan placeholder "Belum ada teks", bukan baris kosong. (Langkah: cek live Task 2.)
4. **Chip tipe untuk `true_false` legacy** — harus jatuh ke "ABCD", meniru logika `active` yang sudah ada. (Langkah: blok kode `typeShort` di Task 1, ditinjau saat gate.)
5. **HTML valid & target sentuh** — tombol hapus adalah elemen sibling dari tombol toggle (bukan `<button>` di dalam `<button>`); baris ringkas tidak meluber di layar sempit (truncate). (Langkah: struktur di Task 1 + cek sempit di Task 2.)

---

### Task 1: Accordion — state, handler, baris ringkas, render bersyarat

**Files:**
- Modify: `apps/web/src/app/quizzes/create/page.tsx` (impor ikon ~baris 10-40; state ~176; handler 219-237; sukses AI ~543; kartu soal 885-1528)

**Interfaces:**
- Produces: `openQuestionIdx: number` (state; `-1` = semua tertutup); baris ringkas ber-ARIA `aria-expanded`; editor lengkap dirender hanya untuk `qIdx === openQuestionIdx`.

- [ ] **Step 1: Tambah impor `ChevronDown`** ke daftar impor lucide-react (di samping ikon lain yang sudah ada, mis. `Clock`).

- [ ] **Step 2: Tambah state** tepat setelah `const [questions, setQuestions] = useState<QuestionFormItem[]>([...]);` (baris ~176):

```ts
const [openQuestionIdx, setOpenQuestionIdx] = useState(0);
```

- [ ] **Step 3: Sesuaikan `handleAddQuestion`** (baris 219): setelah `setQuestions([...])`, tambahkan `setOpenQuestionIdx(questions.length);` (indeks soal baru = panjang daftar sebelum append).

- [ ] **Step 4: Sesuaikan `handleRemoveQuestion`** (baris 234): ganti `setQuestions(questions.filter(...))` menjadi dua langkah — filter ke variabel, lalu:

```ts
const remaining = questions.filter((_, idx) => idx !== qIdx);
setQuestions(remaining);
setOpenQuestionIdx((prev) => {
  if (prev > qIdx) return prev - 1;
  if (prev === qIdx) return Math.max(0, qIdx - 1);
  return prev;
});
```

- [ ] **Step 5: Reset indeks saat AI selesai** (baris ~543): tepat setelah `setQuestions(generated);` tambahkan `setOpenQuestionIdx(0);`.

- [ ] **Step 6: Ganti className kartu** (baris 888) menjadi padding kondisional — terbuka `p-6`, tertutup kompak:

```jsx
className={`bg-siqap-cream border-2 border-siqap-border rounded-3xl shadow-md relative ${qIdx === openQuestionIdx ? "p-6" : "py-3 px-4"}`}
```

- [ ] **Step 7: Sisipkan baris ringkas + bungkus editor** — tepat setelah `>` pembuka kartu (setelah baris 889), sisipkan:

```jsx
{/* Baris ringkas: selalu tampil, berfungsi sebagai toggle */}
<div className="flex items-center gap-2">
  <button
    type="button"
    onClick={() => setOpenQuestionIdx(qIdx === openQuestionIdx ? -1 : qIdx)}
    aria-expanded={qIdx === openQuestionIdx}
    className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
  >
    <span className="text-xs font-black uppercase tracking-wider bg-siqap-navy text-white px-3 py-1 rounded-xl shrink-0">
      #{qIdx + 1}
    </span>
    <span className="text-[11px] font-black bg-siqap-orange text-siqap-navy px-2.5 py-1 rounded-lg shrink-0">
      {typeShort}
    </span>
    <span className={`text-xs font-bold truncate ${(q.text || "").trim() ? "text-siqap-navy" : "text-siqap-muted italic"}`}>
      {(q.text || "").trim() || "Belum ada teks"}
    </span>
    <span className="ml-auto text-[11px] font-bold text-siqap-muted shrink-0">{q.timeLimitSec} dtk</span>
    <ChevronDown
      className={`w-4 h-4 text-siqap-orange shrink-0 transition-transform ${qIdx === openQuestionIdx ? "rotate-180" : ""}`}
    />
  </button>
  {questions.length > 1 && (
    <button
      type="button"
      onClick={() => handleRemoveQuestion(qIdx)}
      aria-label={`Hapus soal ${qIdx + 1}`}
      title="Hapus soal ini"
      className="p-2 text-quiz-red hover:text-quiz-red-dark transition shrink-0"
    >
      <Trash2 className="w-4 h-4" />
    </button>
  )}
</div>
{qIdx === openQuestionIdx && (
  <>
```

Lalu **tutup** setelah blok penjelasan (`</div>` terakhir isi kartu, sebelum `</div>` penutup kartu di baris ~1527):

```jsx
  </>
)}
```

- [ ] **Step 8: Definisikan `typeShort`** di dalam `questions.map`, sebelum `return` JSX kartu — meniru logika `active` yang sudah ada:

```jsx
const typeShort = (
  QUESTION_THEMES.find(
    (t) => t.id === q.type || (t.id === "multiple_choice" && q.type === "true_false")
  ) ?? QUESTION_THEMES[0]
).short;
```

- [ ] **Step 9: Rapikan header editor (yang kini hanya tampil saat terbuka):** hapus span badge `Nomor #{qIdx + 1}` dari header dalam (baris 891-894, sudah ada di baris ringkas) dan hapus blok tombol hapus di header dalam (baris 940-948, sudah dipindah ke baris ringkas). Header dalam tersisa: tab tipe (kiri) + dropdown waktu (kanan).

- [ ] **Step 10: Jalankan gate** — `pnpm check-types`, `pnpm lint`, `pnpm test` — semuanya harus lulus.

- [ ] **Step 11: Build web** — `pnpm build` (atau `pnpm --filter @siqap/web build`) harus sukses.

- [ ] **Step 12: Commit** — `git add apps/web/src/app/quizzes/create/page.tsx docs/superpowers/` lalu `git commit -m "web: one-open-at-a-time accordion for quiz builder"`.

### Task 2: Deploy & verifikasi live

**Files:** tidak ada perubahan kode; push + verifikasi.

- [ ] **Step 1: Push** `git push origin master` → Vercel deploy otomatis; tunggu hingga selesai.

- [ ] **Step 2: Cek struktur live** — snapshot a11y `https://siqap.vercel.app/quizzes/create`: hanya SATU editor lengkap terbuka (tab tipe terlihat sekali), baris ringkas lain menampilkan `#N` + chip tipe + teks + waktu + chevron, `aria-expanded` benar.

- [ ] **Step 3: Checklist manual** (bersama pemilik proyek): (a) klik baris → buka/tutup; (b)Tambah Pertanyaan → soal baru terbuka; (c) hapus soal tengah saat terbuka → indeks tetap benar; (d) generate AI → soal #1 terbuka; (e) soal kosong → "Belum ada teks"; (f) lebar HP ±375px → baris tidak meluber.

- [ ] **Step 4: Laporan** — ringkasan perubahan + bukti verifikasi ke pemilik proyek.
