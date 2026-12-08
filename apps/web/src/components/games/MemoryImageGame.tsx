"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import confetti from "canvas-confetti";
import {
  Clock,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Trophy,
  Upload,
  Image as ImageIcon,
  EyeOff,
  KeyRound,
  Loader2,
} from "lucide-react";
import { sounds } from "@/lib/sound";
import { launchArenaAsHost } from "@/lib/host-arena";

interface MemoryQuestionItem {
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
}

const DEFAULT_MEMORY_QUESTIONS: MemoryQuestionItem[] = [
  {
    question: "Berapa jumlah balon berwarna yang melayang di langit pada gambar tadi?",
    options: ["1 balon", "2 balon", "3 balon", "4 balon"],
    correctIndex: 2,
  },
  {
    question: "Apa warna atap rumah sekolah yang ada di tengah gambar?",
    options: ["Biru tua", "Oranye", "Hijau daun", "Ungu"],
    correctIndex: 1,
  },
  {
    question: "Di sebelah kanan gambar, benda apa yang berada di atas sungai?",
    options: ["Perahu layar", "Jembatan besi", "Bebek kuning", "Mobil merah"],
    correctIndex: 0,
  },
  {
    question: "Berapa jumlah bunga warna-warni yang tumbuh di rumput bagian bawah?",
    options: ["2 bunga", "3 bunga", "4 bunga", "5 bunga"],
    correctIndex: 1,
  },
];

const OPTION_STYLES = [
  { label: "A", shape: "▲", cls: "bg-quiz-red text-white border-quiz-red" },
  { label: "B", shape: "◆", cls: "bg-quiz-yellow text-siqap-navy-dark border-quiz-yellow" },
  { label: "C", shape: "●", cls: "bg-quiz-green text-siqap-navy-dark border-quiz-green" },
  { label: "D", shape: "■", cls: "bg-quiz-purple text-white border-quiz-purple" },
];

function resizeImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("File bukan gambar valid."));
      img.onload = () => {
        const maxSide = 720;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas tidak didukung."));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function DefaultMemorySceneSvg() {
  return (
    <svg viewBox="0 0 420 260" className="w-full max-h-72 rounded-2xl border-2 border-siqap-navy bg-white block mx-auto">
      <rect width="420" height="260" fill="#7DD3FC" />
      {/* Sun */}
      <circle cx="52" cy="46" r="24" fill="#F5B031" stroke="#B45309" strokeWidth="3.5" />
      {/* 3 colorful balloons */}
      <g>
        <ellipse cx="140" cy="48" rx="14" ry="18" fill="#C93C42" stroke="#1E1240" strokeWidth="2.5" />
        <line x1="140" y1="66" x2="140" y2="90" stroke="#1E1240" strokeWidth="2" />
        <ellipse cx="205" cy="36" rx="14" ry="18" fill="#6F52E0" stroke="#1E1240" strokeWidth="2.5" />
        <line x1="205" y1="54" x2="205" y2="78" stroke="#1E1240" strokeWidth="2" />
        <ellipse cx="272" cy="52" rx="14" ry="18" fill="#F5B031" stroke="#1E1240" strokeWidth="2.5" />
        <line x1="272" y1="70" x2="272" y2="94" stroke="#1E1240" strokeWidth="2" />
      </g>
      {/* Green meadow */}
      <rect x="0" y="168" width="420" height="92" fill="#2DB87A" />
      {/* River + Sailboat on right */}
      <path d="M285 168 Q320 205 295 260 L420 260 L420 168 Z" fill="#38BDF8" stroke="#0284C7" strokeWidth="3" />
      <polygon points="355,205 355,172 382,205" fill="#FFF7F2" stroke="#1E1240" strokeWidth="2.5" />
      <path d="M342 208 H388 L380 220 H350 Z" fill="#C93C42" stroke="#1E1240" strokeWidth="2.5" />
      {/* School house with orange roof */}
      <rect x="128" y="132" width="110" height="74" rx="6" fill="#FFF7F2" stroke="#1E1240" strokeWidth="3.5" />
      <polygon points="116,136 183,88 250,136" fill="#FC8235" stroke="#1E1240" strokeWidth="3.5" strokeLinejoin="round" />
      <rect x="169" y="164" width="28" height="42" rx="4" fill="#92400E" stroke="#1E1240" strokeWidth="2.5" />
      <rect x="140" y="148" width="20" height="20" rx="3" fill="#7DD3FC" stroke="#1E1240" strokeWidth="2.5" />
      <rect x="206" y="148" width="20" height="20" rx="3" fill="#7DD3FC" stroke="#1E1240" strokeWidth="2.5" />
      {/* Tree on left */}
      <rect x="44" y="176" width="16" height="46" rx="4" fill="#92400E" stroke="#1E1240" strokeWidth="2.5" />
      <circle cx="52" cy="160" r="24" fill="#15803D" stroke="#1E1240" strokeWidth="2.5" />
      {/* 3 flowers */}
      <circle cx="95" cy="236" r="10" fill="#F5B031" stroke="#1E1240" strokeWidth="2.5" />
      <circle cx="95" cy="236" r="4" fill="#C93C42" />
      <circle cx="155" cy="240" r="10" fill="#6F52E0" stroke="#1E1240" strokeWidth="2.5" />
      <circle cx="155" cy="240" r="4" fill="#F5B031" />
      <circle cx="222" cy="235" r="10" fill="#FC8235" stroke="#1E1240" strokeWidth="2.5" />
      <circle cx="222" cy="235" r="4" fill="#FFF7F2" />
    </svg>
  );
}

export function MemoryImageGame({ onBack }: { onBack: () => void }) {
  const router = useRouter();
  const [tab, setTab] = useState<"play" | "create">("play");
  const [isHosting, setIsHosting] = useState(false);

  // Active game session state
  const [phase, setPhase] = useState<"ready" | "memorize" | "quiz" | "done">("ready");
  const [activeImageUrl, setActiveImageUrl] = useState<string | null>(null);
  const [activeMemorizeSec, setActiveMemorizeSec] = useState(10);
  const [activeQuestions, setActiveQuestions] = useState<MemoryQuestionItem[]>(
    DEFAULT_MEMORY_QUESTIONS
  );
  const [memorizeLeft, setMemorizeLeft] = useState(10);
  const [qIndex, setQIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);

  // Custom Memory Quiz Builder state
  const [customImageUrl, setCustomImageUrl] = useState<string | null>(null);
  const [customMemorizeSec, setCustomMemorizeSec] = useState(10);
  const [customQuestions, setCustomQuestions] = useState<MemoryQuestionItem[]>([
    {
      question: "",
      options: ["", "", "", ""],
      correctIndex: 0,
    },
  ]);
  const [builderError, setBuilderError] = useState<string | null>(null);

  useEffect(() => {
    if (phase !== "memorize") return;
    if (memorizeLeft <= 0) {
      setPhase("quiz");
      return;
    }
    const timer = setInterval(() => {
      setMemorizeLeft((s) => {
        if (s <= 1) {
          setPhase("quiz");
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [phase, memorizeLeft]);

  const startSession = (
    imageUrl: string | null,
    memorizeSec: number,
    questions: MemoryQuestionItem[]
  ) => {
    setActiveImageUrl(imageUrl);
    setActiveMemorizeSec(memorizeSec);
    setActiveQuestions(questions);
    setMemorizeLeft(memorizeSec);
    setQIndex(0);
    setSelected(null);
    setCorrectCount(0);
    setTab("play");
    setPhase("memorize");
  };

  const handleSelectOption = (optIdx: number) => {
    if (selected !== null) return;
    setSelected(optIdx);
    const current = activeQuestions[qIndex];
    if (optIdx === current.correctIndex) {
      sounds.correct();
      setCorrectCount((c) => c + 1);
    } else {
      sounds.wrong();
    }
  };

  const handleNextQuestion = () => {
    if (qIndex + 1 >= activeQuestions.length) {
      setPhase("done");
      sounds.podium();
      confetti({ particleCount: 100, spread: 75, origin: { y: 0.6 } });
      return;
    }
    setQIndex((i) => i + 1);
    setSelected(null);
  };

  const handleCustomUpload = async (file: File | null) => {
    if (!file || !file.type.startsWith("image/")) {
      setBuilderError("Pilih file gambar JPG, PNG, atau WebP.");
      return;
    }
    setBuilderError(null);
    try {
      const dataUrl = await resizeImageFile(file);
      setCustomImageUrl(dataUrl);
    } catch (err: unknown) {
      setBuilderError(err instanceof Error ? err.message : "Gagal memproses gambar.");
    }
  };

  const handlePlayCustom = () => {
    setBuilderError(null);
    if (!customImageUrl) {
      setBuilderError("Upload gambar hafalan terlebih dahulu!");
      return;
    }
    for (let i = 0; i < customQuestions.length; i++) {
      const cq = customQuestions[i];
      if (!cq.question.trim()) {
        setBuilderError(`Pertanyaan #${i + 1} tidak boleh kosong.`);
        return;
      }
      if (cq.options.some((o) => !o.trim())) {
        setBuilderError(`Semua pilihan A–D pada pertanyaan #${i + 1} wajib diisi.`);
        return;
      }
    }
    startSession(customImageUrl, customMemorizeSec, customQuestions);
  };

  const handleHostMemory = async (
    imageUrl: string | null,
    memorizeSec: number,
    qs: MemoryQuestionItem[],
    validateCustom = false
  ) => {
    setBuilderError(null);
    if (validateCustom) {
      if (!imageUrl) {
        setBuilderError("Upload gambar hafalan terlebih dahulu!");
        return;
      }
      for (let i = 0; i < qs.length; i++) {
        if (!qs[i].question.trim() || qs[i].options.some((o) => !o.trim())) {
          setBuilderError(`Lengkapi pertanyaan dan pilihan A–D nomor #${i + 1}.`);
          return;
        }
      }
    }
    setIsHosting(true);
    try {
      const pin = await launchArenaAsHost({
        title: "Tes Memori Gambar SMP",
        description: "Hafalkan gambar terlebih dahulu lalu jawab pertanyaan dari ingatan!",
        questions: qs.map((q) => ({
          type: "memory",
          text: q.question,
          ...(imageUrl ? { imageUrl } : {}),
          options: q.options.map((text, idx) => ({
            text,
            ...(idx === 0 ? { icon: String(memorizeSec) } : {}),
          })),
          correctIndexes: [q.correctIndex],
          timeLimitSec: memorizeSec + 20,
        })),
      });
      router.push(`/host/${pin}`);
    } catch (err: unknown) {
      setBuilderError(err instanceof Error ? err.message : "Gagal membuat sesi Host.");
    } finally {
      setIsHosting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="bg-white border-2 border-siqap-orange-dark rounded-3xl p-5 sm:p-6 shadow-md space-y-5">
        {/* Top Header + Mode Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-black uppercase tracking-wider text-siqap-orange-dark">
              GAMES SMP · TES MEMORI GAMBAR
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-siqap-navy">
              Menghafal Gambar &amp; Jawab Soal
            </h2>
          </div>

          <div className="flex items-center bg-siqap-cream p-1 rounded-xl border border-siqap-border">
            <button
              type="button"
              onClick={() => setTab("play")}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                tab === "play" ? "bg-siqap-navy text-white" : "text-siqap-muted hover:text-siqap-navy"
              }`}
            >
              Main Tes Memori
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("create");
                setPhase("ready");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                tab === "create"
                  ? "bg-siqap-orange text-siqap-navy"
                  : "text-siqap-muted hover:text-siqap-navy"
              }`}
            >
              + Buat Kuis Memori Sendiri
            </button>
          </div>
        </div>

        {/* =================================================================
            TAB 1: BUILD CUSTOM MEMORY QUIZ
        ================================================================== */}
        {tab === "create" ? (
          <div className="space-y-4">
            {builderError && (
              <div className="p-3 rounded-xl bg-quiz-red/10 border border-quiz-red text-xs font-bold text-quiz-red-dark">
                {builderError}
              </div>
            )}

            {/* Upload Image + Memorize Duration */}
            <div className="rounded-2xl border-2 border-dashed border-siqap-orange/60 bg-siqap-cream/60 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black text-siqap-navy inline-flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-siqap-orange" />
                  <span>1. Upload Gambar untuk Dihafal</span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-siqap-muted">Durasi Hafal:</span>
                  <select
                    value={customMemorizeSec}
                    onChange={(e) => setCustomMemorizeSec(Number(e.target.value))}
                    className="text-xs font-black px-2.5 py-1.5 rounded-lg bg-white border border-siqap-border text-siqap-navy"
                  >
                    <option value={5}>5 Detik</option>
                    <option value={8}>8 Detik</option>
                    <option value={10}>10 Detik</option>
                    <option value={15}>15 Detik</option>
                  </select>
                  <label className="px-3 py-1.5 rounded-lg bg-siqap-orange hover:bg-siqap-orange-hover text-siqap-navy font-black text-xs inline-flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{customImageUrl ? "Ganti Gambar" : "Upload Gambar"}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        void handleCustomUpload(file);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              </div>

              {customImageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={customImageUrl}
                  alt="Preview gambar tes memori"
                  className="max-h-52 w-auto mx-auto rounded-xl border-2 border-siqap-navy object-contain bg-white"
                />
              )}
            </div>

            {/* Custom Questions List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-siqap-navy uppercase tracking-wider">
                  2. Buat Pertanyaan Sesuai Gambar ({customQuestions.length} Soal)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setCustomQuestions([
                      ...customQuestions,
                      { question: "", options: ["", "", "", ""], correctIndex: 0 },
                    ])
                  }
                  className="text-xs font-black text-siqap-orange-dark inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Pertanyaan</span>
                </button>
              </div>

              {customQuestions.map((cq, qIdx) => (
                <div
                  key={qIdx}
                  className="p-4 rounded-2xl bg-siqap-cream/50 border border-siqap-border space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-siqap-navy">
                      Pertanyaan #{qIdx + 1}
                    </span>
                    {customQuestions.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setCustomQuestions(customQuestions.filter((_, i) => i !== qIdx))
                        }
                        className="text-quiz-red p-1 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={cq.question}
                    onChange={(e) => {
                      const next = [...customQuestions];
                      next[qIdx].question = e.target.value;
                      setCustomQuestions(next);
                    }}
                    placeholder="Contoh: Benda apa yang ada di pojok kiri gambar?"
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-siqap-border text-xs font-bold text-siqap-navy focus:outline-none focus:border-siqap-orange"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {cq.options.map((opt, oIdx) => {
                      const isCorrect = cq.correctIndex === oIdx;
                      const st = OPTION_STYLES[oIdx];
                      return (
                        <div
                          key={oIdx}
                          className={`flex items-center gap-2 p-2 rounded-xl border-2 bg-white ${
                            isCorrect ? "border-quiz-green bg-quiz-green/10" : "border-siqap-border"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...customQuestions];
                              next[qIdx].correctIndex = oIdx;
                              setCustomQuestions(next);
                            }}
                            title="Tandai sebagai jawaban benar"
                            className={`w-7 h-7 rounded-lg text-xs font-black shrink-0 cursor-pointer ${
                              isCorrect ? "bg-quiz-green text-siqap-navy" : st.cls
                            }`}
                          >
                            {isCorrect ? "✓" : st.label}
                          </button>
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) => {
                              const next = [...customQuestions];
                              next[qIdx].options[oIdx] = e.target.value;
                              setCustomQuestions(next);
                            }}
                            placeholder={`Pilihan ${st.label}...`}
                            className="flex-1 text-xs font-bold text-siqap-navy bg-transparent focus:outline-none min-w-0"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={onBack}
                className="px-4 py-2.5 rounded-xl bg-siqap-cream border border-siqap-border text-siqap-navy font-bold text-xs cursor-pointer"
              >
                ← Pilih Game Lain
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handlePlayCustom}
                  className="px-4 py-3 rounded-2xl bg-siqap-cream hover:bg-siqap-sand border-2 border-siqap-navy text-siqap-navy font-black text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Main Sendiri</span>
                </button>
                <button
                  type="button"
                  disabled={isHosting}
                  onClick={() =>
                    void handleHostMemory(customImageUrl, customMemorizeSec, customQuestions, true)
                  }
                  className="px-5 py-3 rounded-2xl bg-siqap-orange hover:bg-siqap-orange-hover disabled:opacity-60 text-siqap-navy font-black text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
                >
                  {isHosting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <KeyRound className="w-4 h-4" />
                  )}
                  <span>{isHosting ? "Membuat PIN..." : "Mulai sebagai Host (PIN)"}</span>
                </button>
              </div>
            </div>
          </div>
        ) : phase === "ready" ? (
          /* =================================================================
             READY SCREEN
          ================================================================== */
          <div className="text-center py-6 space-y-4">
            <p className="text-sm font-semibold text-siqap-muted max-w-md mx-auto">
              Sebuah gambar akan tampil selama <strong>10 detik</strong>. Perhatikan warna, jumlah benda, dan posisinya! Setelah gambar ditutup, jawab <strong>4 soal</strong> dari ingatanmu.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onBack}
                className="px-4 py-2.5 rounded-xl bg-siqap-cream border border-siqap-border text-siqap-navy font-bold text-xs cursor-pointer"
              >
                ← Pilih Game Lain
              </button>
              <button
                type="button"
                onClick={() => startSession(null, 10, DEFAULT_MEMORY_QUESTIONS)}
                className="px-5 py-3 rounded-2xl bg-siqap-cream hover:bg-siqap-sand border-2 border-siqap-navy text-siqap-navy font-black text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Main Sendiri</span>
              </button>
              <button
                type="button"
                disabled={isHosting}
                onClick={() => void handleHostMemory(null, 10, DEFAULT_MEMORY_QUESTIONS, false)}
                className="px-5 py-3 rounded-2xl bg-siqap-orange hover:bg-siqap-orange-hover disabled:opacity-60 text-siqap-navy font-black text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
              >
                {isHosting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <KeyRound className="w-4 h-4" />
                )}
                <span>{isHosting ? "Membuat PIN..." : "Mulai sebagai Host (PIN)"}</span>
              </button>
            </div>
          </div>
        ) : phase === "memorize" ? (
          /* =================================================================
             PHASE 1: MEMORIZE IMAGE WITH COUNTDOWN
          ================================================================== */
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="space-y-4 text-center"
          >
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-siqap-orange text-siqap-navy text-xs font-black uppercase tracking-wider">
                Tahap 1 · Hafalkan Gambar Ini!
              </span>
              <span className="px-3 py-1 rounded-xl bg-quiz-red text-white text-sm font-black inline-flex items-center gap-1.5 animate-pulse">
                <Clock className="w-4 h-4" />
                <span>{memorizeLeft} dtk</span>
              </span>
            </div>

            <div className="h-2.5 w-full rounded-full bg-siqap-cream overflow-hidden">
              <div
                className="h-full bg-siqap-orange transition-all duration-500 ease-linear"
                style={{ width: `${(memorizeLeft / Math.max(activeMemorizeSec, 1)) * 100}%` }}
              />
            </div>

            {activeImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={activeImageUrl}
                alt="Gambar untuk dihafal"
                className="max-h-72 w-auto mx-auto rounded-2xl border-2 border-siqap-navy object-contain bg-siqap-cream shadow-md"
              />
            ) : (
              <DefaultMemorySceneSvg />
            )}

            <button
              type="button"
              onClick={() => setPhase("quiz")}
              className="px-5 py-2.5 rounded-xl bg-siqap-navy hover:bg-siqap-navy-dark text-white font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <EyeOff className="w-4 h-4" />
              <span>Saya Sudah Hafal, Lanjut ke Soal →</span>
            </button>
          </motion.div>
        ) : phase === "quiz" ? (
          /* =================================================================
             PHASE 2: IMAGE HIDDEN -> ANSWER MEMORY QUESTIONS
          ================================================================== */
          <motion.div
            key={qIndex}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-siqap-navy text-siqap-orange text-xs font-black uppercase tracking-wider">
                Gambar Ditutup · Soal {qIndex + 1}/{activeQuestions.length}
              </span>
              <span className="text-xs font-black text-siqap-navy">
                Benar: {correctCount}
              </span>
            </div>

            <h3 className="text-lg sm:text-xl font-black text-siqap-navy leading-snug">
              {activeQuestions[qIndex].question}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeQuestions[qIndex].options.map((opt, idx) => {
                const st = OPTION_STYLES[idx];
                const isPicked = selected === idx;
                const isAnswer = idx === activeQuestions[qIndex].correctIndex;
                let ring = "";
                if (selected !== null) {
                  if (isAnswer) ring = "ring-4 ring-quiz-green scale-[1.02]";
                  else if (isPicked) ring = "ring-4 ring-quiz-red opacity-85";
                  else ring = "opacity-45";
                }
                return (
                  <motion.button
                    key={idx}
                    type="button"
                    disabled={selected !== null}
                    whileTap={selected === null ? { scale: 0.96 } : undefined}
                    onClick={() => handleSelectOption(idx)}
                    className={`min-h-[58px] p-4 rounded-2xl border-2 text-left flex items-center gap-3 font-extrabold shadow-sm cursor-pointer transition ${st.cls} ${ring}`}
                  >
                    <span className="w-7 h-7 rounded-lg bg-black/15 flex items-center justify-center text-xs font-black shrink-0">
                      {st.shape}
                    </span>
                    <span className="text-sm leading-snug">{opt}</span>
                  </motion.button>
                );
              })}
            </div>

            {selected !== null && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="px-5 py-2.5 rounded-xl bg-siqap-navy hover:bg-siqap-navy-dark text-white font-black text-xs cursor-pointer"
                >
                  {qIndex + 1 >= activeQuestions.length
                    ? "Lihat Skor Memori →"
                    : "Soal Berikutnya →"}
                </button>
              </div>
            )}
          </motion.div>
        ) : (
          /* =================================================================
             DONE SCREEN
          ================================================================== */
          <div className="text-center py-4 space-y-4">
            <Trophy className="w-14 h-14 text-siqap-orange-dark mx-auto" />
            <h3 className="text-2xl font-black text-siqap-navy">Tes Memori Selesai!</h3>
            <p className="text-sm font-bold text-siqap-muted">
              Kamu mengingat{" "}
              <span className="text-siqap-orange-dark font-black">
                {correctCount} dari {activeQuestions.length}
              </span>{" "}
              soal dengan tepat!
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={onBack}
                className="px-4 py-2.5 rounded-xl bg-siqap-cream border border-siqap-border text-siqap-navy font-bold text-xs cursor-pointer"
              >
                ← Pilih Game Lain
              </button>
              <button
                type="button"
                onClick={() =>
                  startSession(activeImageUrl, activeMemorizeSec, activeQuestions)
                }
                className="px-5 py-2.5 rounded-xl bg-siqap-orange hover:bg-siqap-orange-hover text-siqap-navy font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Ulangi Tes Memori</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
