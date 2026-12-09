# Rapikan Dashboard Buat Kuis (`/quizzes/create`)

Tanggal: 2026-12-10 · Status: menunggu persetujuan pemilik proyek · Area: C (UI) · File tunggal: `apps/web/src/app/quizzes/create/page.tsx`

## Intent

Halaman buat kuis terlihat "rumit berantakan": **semua soal terbuka penuh sekaligus** — setiap kartu menampilkan badge nomor + 6 tab tipe + dropdown waktu + textarea pertanyaan + blok gambar + panel editor khusus tipe + opsi jawaban + pembahasan. Dengan beberapa soal, halaman jadi dinding kontrol tanpa hierarki.

Permintaan: rapikan tampilannya **tanpa menghilangkan kemampuan tipe soal baru** (Tarik Garis, Esai, Cocokkan Gambar, Puzzle, Memory — diminta Kaprodi untuk demo 10 Des 2026).

## Goals / Non-goals / Anti-goal

- **Goals:** daftar soal ringkas saat diam; editor terbuka satu per satu; hierarki jelas; tetap layak di HP.
- **Non-goals:** tidak mengubah logika simpan/generate/AI, tidak mengubah perilaku tipe soal, tidak menyentuh halaman lain, tidak mengubah API/kontrak.
- **Anti-goal:** tidak ada fitur yang hilang — 6 tipe tetap ada, semua kontrol tetap bisa diakses.

## Pendekatan yang dipertimbangkan

1. **Accordion satu-terbuka — DIPILIH.** Setiap soal jadi baris ringkas (nomor + chip tipe + potongan teks + waktu + chevron); klik baris membuka editor lengkapnya di tempat. Trade-off: pindah antar-soal butuh klik (wajar), tapi halaman jadi jauh lebih pendek dan jelas. Risiko rendah: satu state baru + render bersyarat; semua handler tidak disentuh. Ramah HP (kolom tunggal tetap).
2. **Sidebar daftar + panel editor (master-detail)** — lebih "app-like", tapi restrukturisasi besar, tampil buruk di HP, risiko tinggi menjelang acara hari ini.
3. **Biarkan semua terbuka, rapikan styling saja** — tidak menyelesaikan akar masalah (dinding kontrol tetap ada).

## Desain (menunggu persetujuan)

- State baru `openQuestionIdx: number`, default `0` (soal pertama terbuka).
- Di dalam `questions.map`: **baris ringkas selalu tampil**; **editor lengkap** (header + tab tipe + pertanyaan + gambar + panel tipe + opsi + pembahasan) dirender hanya saat `qIdx === openQuestionIdx`.
- Isi baris ringkas: `#N` · chip tipe (label short, mis. "Tarik Garis") · teks soal ±60 karakter (placeholder "Belum ada teks") · chip waktu (mis. "30 dtk") · ikon hapus (jika >1 soal) · chevron buka/tutup.
- **Tambah soal** → soal baru terbuka. **Hapus soal** → indeks disesuaikan. **Generate AI** → soal pertama terbuka.
- Bagian global tidak berubah: banner PIN, judul/deskripsi, toolbar durasi default + "Terapkan ke Semua", header aksi (Import PDF / AI / Simpan Draf / Simpan & Buat PIN), modal AI.

## Verifikasi

- Gate: `pnpm check-types`, `pnpm lint`, `pnpm test`, `pnpm build` (web).
- Push → Vercel deploy otomatis → cek struktur live (snapshot a11y) + review visual oleh pemilik proyek.
- Tanpa perubahan realtime → tidak perlu deploy Render.
