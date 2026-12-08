"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import confetti from "canvas-confetti";
import { RotateCcw, Trophy, Clock, Eye, EyeOff, Upload, AlertTriangle, KeyRound, Loader2, Play, Plus } from "lucide-react";
import { sounds } from "@/lib/sound";
import { launchArenaAsHost } from "@/lib/host-arena";

interface PuzzleGameProps {
  mode: "sd" | "smp";
  title: string;
  onBack: () => void;
}

const TIME_LIMIT_SEC = 60;

const SD_GRID_OPTIONS = [
  { size: 2, label: "2×2 (4 Keping)" },
  { size: 3, label: "3×3 (9 Keping)" },
  { size: 4, label: "4×4 (16 Keping)" },
];

const SMP_GRID_OPTIONS = [
  { size: 4, label: "4×4 (16 Keping)" },
  { size: 5, label: "5×5 (25 Keping)" },
  { size: 6, label: "6×6 (36 Keping)" },
];

function cropImageToSquareDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("File bukan gambar valid."));
      img.onload = () => {
        const size = 540;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas tidak tersedia."));
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function createShuffledOrder(count: number): number[] {
  const arr = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  if (arr.every((v, idx) => v === idx)) {
    [arr[0], arr[1]] = [arr[1], arr[0]];
  }
  return arr;
}

/**
 * Original 300×300 vector artwork for SD (3×3): "Taman & Sekolah Ceria".
 * Rich landmarks in every quadrant so each sliced tile is visually distinct.
 */
function SdArtworkContent() {
  return (
    <>
      <defs>
        <linearGradient id="sd-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="65%" stopColor="#FEF3C7" />
          <stop offset="100%" stopColor="#FDE68A" />
        </linearGradient>
      </defs>
      {/* Sky */}
      <rect width="300" height="300" fill="url(#sd-sky)" />

      {/* Rainbow arc across top-middle */}
      <path d="M35 170 A115 115 0 0 1 265 170" fill="none" stroke="#EF4444" strokeWidth="12" />
      <path d="M47 170 A103 103 0 0 1 253 170" fill="none" stroke="#FC8235" strokeWidth="12" />
      <path d="M59 170 A91 91 0 0 1 241 170" fill="none" stroke="#F5B031" strokeWidth="12" />
      <path d="M71 170 A79 79 0 0 1 229 170" fill="none" stroke="#2DB87A" strokeWidth="12" />
      <path d="M83 170 A67 67 0 0 1 217 170" fill="none" stroke="#6F52E0" strokeWidth="12" />

      {/* Smiling Sun (top-left) */}
      <circle cx="54" cy="52" r="28" fill="#F5B031" stroke="#B45309" strokeWidth="4" />
      <circle cx="46" cy="48" r="3" fill="#1E1240" />
      <circle cx="62" cy="48" r="3" fill="#1E1240" />
      <path d="M46 58 Q54 65 62 58" stroke="#1E1240" strokeWidth="3" strokeLinecap="round" fill="none" />

      {/* Fluffy cloud (top-right) */}
      <g fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2.5">
        <circle cx="225" cy="56" r="18" />
        <circle cx="246" cy="50" r="22" />
        <circle cx="268" cy="58" r="16" />
        <rect x="220" y="56" width="52" height="18" rx="9" stroke="none" />
      </g>

      {/* Hot air balloon (top-center) */}
      <ellipse cx="155" cy="46" rx="18" ry="22" fill="#C93C42" stroke="#1E1240" strokeWidth="3" />
      <path d="M155 24 V68 M143 28 Q155 46 143 64 M167 28 Q155 46 167 64" stroke="#FFF7F2" strokeWidth="2.5" fill="none" />
      <rect x="148" y="72" width="14" height="10" rx="2" fill="#B45309" stroke="#1E1240" strokeWidth="2.5" />

      {/* Distant mountains */}
      <polygon points="0,205 75,118 155,205" fill="#16A34A" stroke="#1E1240" strokeWidth="3" />
      <polygon points="115,205 208,108 300,205" fill="#15803D" stroke="#1E1240" strokeWidth="3" />
      <polygon points="190,127 208,108 226,127" fill="#FFF7F2" />

      {/* Green meadow */}
      <rect x="0" y="196" width="300" height="104" fill="#2DB87A" />

      {/* Winding blue river (bottom-right) */}
      <path d="M180 196 Q220 230 190 262 T235 300 L300 300 L300 196 Z" fill="#38BDF8" stroke="#0284C7" strokeWidth="3" />
      {/* Little sailboat on river */}
      <polygon points="246,246 246,216 270,246" fill="#FFF7F2" stroke="#1E1240" strokeWidth="2.5" />
      <path d="M234 250 H276 L268 262 H242 Z" fill="#C93C42" stroke="#1E1240" strokeWidth="2.5" />

      {/* Cheerful school house (bottom-left/center) */}
      <rect x="78" y="168" width="94" height="72" rx="6" fill="#FFF7F2" stroke="#1E1240" strokeWidth="3.5" />
      <polygon points="68,172 125,126 182,172" fill="#FC8235" stroke="#1E1240" strokeWidth="3.5" strokeLinejoin="round" />
      <rect x="112" y="200" width="26" height="40" rx="4" fill="#B45309" stroke="#1E1240" strokeWidth="3" />
      <rect x="88" y="182" width="18" height="18" rx="3" fill="#7DD3FC" stroke="#1E1240" strokeWidth="2.5" />
      <rect x="144" y="182" width="18" height="18" rx="3" fill="#7DD3FC" stroke="#1E1240" strokeWidth="2.5" />
      {/* Flag on roof */}
      <line x1="125" y1="126" x2="125" y2="102" stroke="#1E1240" strokeWidth="3" />
      <rect x="125" y="102" width="24" height="8" fill="#C93C42" />
      <rect x="125" y="110" width="24" height="8" fill="#FFFFFF" />

      {/* Tree (left) */}
      <rect x="28" y="210" width="16" height="48" rx="4" fill="#92400E" stroke="#1E1240" strokeWidth="3" />
      <circle cx="36" cy="196" r="24" fill="#15803D" stroke="#1E1240" strokeWidth="3" />
      <circle cx="24" cy="202" r="16" fill="#22C55E" />

      {/* Flowers (bottom-left) */}
      <circle cx="62" cy="274" r="9" fill="#F5B031" stroke="#1E1240" strokeWidth="2.5" />
      <circle cx="62" cy="274" r="3.5" fill="#C93C42" />
      <circle cx="112" cy="278" r="9" fill="#6F52E0" stroke="#1E1240" strokeWidth="2.5" />
      <circle cx="112" cy="278" r="3.5" fill="#F5B031" />
      <circle cx="158" cy="272" r="9" fill="#FC8235" stroke="#1E1240" strokeWidth="2.5" />
      <circle cx="158" cy="272" r="3.5" fill="#FFF7F2" />
    </>
  );
}

/**
 * Original 400×400 vector artwork for SMP (4×4): "Eksplorasi Tata Surya & Sains".
 */
function SmpArtworkContent() {
  return (
    <>
      <defs>
        <linearGradient id="smp-space" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#100820" />
          <stop offset="55%" stopColor="#1E1240" />
          <stop offset="100%" stopColor="#3B1D7A" />
        </linearGradient>
      </defs>
      <rect width="400" height="400" fill="url(#smp-space)" />

      {/* Orbital rings */}
      <ellipse cx="200" cy="200" rx="170" ry="95" fill="none" stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="2.5" strokeDasharray="8 8" transform="rotate(-18 200 200)" />
      <ellipse cx="200" cy="200" rx="125" ry="68" fill="none" stroke="#FFA566" strokeOpacity="0.25" strokeWidth="2" transform="rotate(20 200 200)" />

      {/* Stars scattered */}
      {[
        [36, 40], [120, 28], [260, 44], [358, 52],
        [48, 160], [344, 152], [38, 320], [164, 360], [362, 340],
      ].map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r={i % 2 === 0 ? 4 : 2.5} fill="#FDE68A" />
      ))}

      {/* Glowing Sun (top-left) */}
      <circle cx="68" cy="72" r="42" fill="#FC8235" stroke="#F5B031" strokeWidth="6" />
      <circle cx="68" cy="72" r="28" fill="#F5B031" />

      {/* Saturn with rings (top-right) */}
      <g transform="translate(310, 96) rotate(-18)">
        <ellipse cx="0" cy="0" rx="68" ry="18" fill="none" stroke="#FFA566" strokeWidth="9" />
        <circle cx="0" cy="0" r="36" fill="#F5B031" stroke="#B45309" strokeWidth="4" />
        <path d="M-34 6 Q0 16 34 6" stroke="#EA580C" strokeWidth="5" fill="none" />
        <path d="M-66 4 A68 18 0 0 0 66 4" fill="none" stroke="#FFF7F2" strokeWidth="4" />
      </g>

      {/* Earth (bottom-left) */}
      <g transform="translate(96, 296)">
        <circle cx="0" cy="0" r="56" fill="#0EA5E9" stroke="#E0F2FE" strokeWidth="4" />
        <path d="M-34 -24 Q-10 -40 16 -22 Q26 -4 6 12 Q-18 18 -36 -2 Z" fill="#2DB87A" />
        <path d="M12 18 Q36 12 42 30 Q26 48 6 40 Z" fill="#2DB87A" />
      </g>

      {/* Rocket launching diagonally through center */}
      <g transform="translate(212, 206) rotate(-38)">
        {/* Flame */}
        <polygon points="-14,56 0,94 14,56" fill="#F5B031" />
        <polygon points="-8,56 0,78 8,56" fill="#FFF7F2" />
        {/* Fins */}
        <polygon points="-26,30 -44,62 -20,56" fill="#C93C42" stroke="#1E1240" strokeWidth="3" />
        <polygon points="26,30 44,62 20,56" fill="#C93C42" stroke="#1E1240" strokeWidth="3" />
        {/* Body */}
        <path d="M0 -64 C28 -36 30 16 24 56 H-24 C-30 16 -28 -36 0 -64 Z" fill="#FFF7F2" stroke="#1E1240" strokeWidth="4" />
        {/* Nose cone */}
        <path d="M0 -64 C16 -48 22 -28 24 -18 H-24 C-22 -28 -16 -48 0 -64 Z" fill="#FC8235" stroke="#1E1240" strokeWidth="3.5" />
        {/* Window */}
        <circle cx="0" cy="10" r="14" fill="#38BDF8" stroke="#1E1240" strokeWidth="4" />
      </g>

      {/* Atom symbol (bottom-right) */}
      <g transform="translate(316, 310)">
        <ellipse cx="0" cy="0" rx="46" ry="18" fill="none" stroke="#2DB87A" strokeWidth="4" transform="rotate(30)" />
        <ellipse cx="0" cy="0" rx="46" ry="18" fill="none" stroke="#6F52E0" strokeWidth="4" transform="rotate(-30)" />
        <ellipse cx="0" cy="0" rx="46" ry="18" fill="none" stroke="#FC8235" strokeWidth="4" transform="rotate(90)" />
        <circle cx="0" cy="0" r="10" fill="#FFF7F2" stroke="#1E1240" strokeWidth="3" />
      </g>

      {/* Crescent Moon (mid-left) */}
      <path d="M72 178 A22 22 0 1 1 54 206 A17 17 0 1 0 72 178 Z" fill="#FEF3C7" stroke="#F5B031" strokeWidth="2.5" />
    </>
  );
}

/**
 * Interactive sliced-image jigsaw puzzle:
 * - 3×3 (9 pieces) for SD using ONE complete illustration
 * - 4×4 (16 pieces) for SMP using ONE complete illustration
 */
interface PuzzleRoundItem {
  id: string;
  imageUrl: string | null;
  label: string;
}

export function PuzzleGame({ mode, title, onBack }: PuzzleGameProps) {
  const router = useRouter();
  const gridOptions = mode === "sd" ? SD_GRID_OPTIONS : SMP_GRID_OPTIONS;
  const [gridSize, setGridSize] = useState<number>(mode === "sd" ? 3 : 5);
  const [puzzleRounds, setPuzzleRounds] = useState<PuzzleRoundItem[]>([
    {
      id: "default-1",
      imageUrl: null,
      label: mode === "sd" ? "Ronde 1 · Taman & Sekolah Ceria" : "Ronde 1 · Tata Surya & Sains",
    },
    {
      id: "default-2",
      imageUrl: null,
      label: mode === "sd" ? "Ronde 2 · Tantangan Taman Ceria" : "Ronde 2 · Eksplorasi Luar Angkasa",
    },
  ]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [totalScore, setTotalScore] = useState(0);
  const [allFinished, setAllFinished] = useState(false);

  const [started, setStarted] = useState(false);
  const [isHosting, setIsHosting] = useState(false);
  const [hostError, setHostError] = useState<string | null>(null);
  const totalTiles = gridSize * gridSize;
  const fullSize = mode === "sd" ? 300 : 400;
  const tileSize = fullSize / gridSize;

  const activeRound = puzzleRounds[roundIndex] || puzzleRounds[0];
  const customImageUrl = activeRound?.imageUrl ?? null;

  const [tiles, setTiles] = useState<number[]>(() => createShuffledOrder(totalTiles));
  const [selectedPos, setSelectedPos] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [remainingSec, setRemainingSec] = useState(TIME_LIMIT_SEC);
  const [showHint, setShowHint] = useState(false);

  const isSolved = useMemo(
    () => started && !allFinished && tiles.length === totalTiles && tiles.every((tileValue, idx) => tileValue === idx),
    [started, allFinished, tiles, totalTiles]
  );
  const isTimeUp = started && !allFinished && remainingSec <= 0 && !isSolved;

  const resetBoard = (nextGridSize: number) => {
    setTiles(createShuffledOrder(nextGridSize * nextGridSize));
    setSelectedPos(null);
    setMoves(0);
    setRemainingSec(TIME_LIMIT_SEC);
    setShowHint(false);
  };

  useEffect(() => {
    if (!started || allFinished) return;
    if (isSolved) {
      sounds.podium();
      confetti({ particleCount: 110, spread: 75, origin: { y: 0.6 } });
      return;
    }
    if (remainingSec <= 0) return;
    const timer = setInterval(() => {
      setRemainingSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [started, allFinished, isSolved, remainingSec]);

  const handleGridChange = (newSize: number) => {
    setGridSize(newSize);
  };

  const handleStartSolo = () => {
    setRoundIndex(0);
    setTotalScore(0);
    setAllFinished(false);
    resetBoard(gridSize);
    setStarted(true);
  };

  const handleNextRound = (roundScore: number) => {
    const nextTotal = totalScore + roundScore;
    setTotalScore(nextTotal);
    if (roundIndex + 1 >= puzzleRounds.length) {
      setAllFinished(true);
      sounds.podium();
      confetti({ particleCount: 130, spread: 80, origin: { y: 0.6 } });
      return;
    }
    setRoundIndex((i) => i + 1);
    resetBoard(gridSize);
  };

  const handleUploadImages = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const newItems: PuzzleRoundItem[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!file.type.startsWith("image/")) continue;
      try {
        const dataUrl = await cropImageToSquareDataUrl(file);
        newItems.push({
          id: `custom-${Date.now()}-${i}`,
          imageUrl: dataUrl,
          label: file.name.replace(/\.[^.]+$/, "").slice(0, 24) || `Puzzle #${i + 1}`,
        });
      } catch {
        // skip invalid image
      }
    }
    if (newItems.length === 0) return;
    setPuzzleRounds((prev) => {
      // Replace default placeholders when user uploads their first custom image(s)
      if (prev.every((p) => p.imageUrl === null)) {
        return newItems;
      }
      return [...prev, ...newItems].slice(0, 15);
    });
  };

  const handleRemoveRound = (id: string) => {
    setPuzzleRounds((prev) => {
      const filtered = prev.filter((item) => item.id !== id);
      if (filtered.length === 0) {
        return [
          {
            id: "default-1",
            imageUrl: null,
            label: mode === "sd" ? "Taman & Sekolah Ceria" : "Tata Surya & Sains",
          },
        ];
      }
      return filtered;
    });
  };

  const handleTileClick = (pos: number) => {
    if (isSolved || isTimeUp) return;
    if (selectedPos === null) {
      sounds.tap();
      setSelectedPos(pos);
      return;
    }
    if (selectedPos === pos) {
      setSelectedPos(null);
      return;
    }
    sounds.tap();
    setTiles((prev) => {
      const next = [...prev];
      [next[selectedPos], next[pos]] = [next[pos], next[selectedPos]];
      return next;
    });
    setMoves((m) => m + 1);
    setSelectedPos(null);
  };

  const handleRestart = () => resetBoard(gridSize);

  const handleStartAsHost = async () => {
    setHostError(null);
    setIsHosting(true);
    try {
      const liveGrid = gridSize >= 4 ? "4" : "3";
      const pin = await launchArenaAsHost({
        title: `${title} (${puzzleRounds.length} Ronde)`,
        description: `Tantangan Puzzle ${mode.toUpperCase()} · ${puzzleRounds.length} gambar × 1 menit!`,
        questions: puzzleRounds.map((item, idx) => ({
          type: "puzzle",
          text: `Ronde #${idx + 1}: Susun potongan gambar "${item.label}" dalam 1 menit!`,
          ...(item.imageUrl ? { imageUrl: item.imageUrl } : {}),
          options: [
            {
              text: liveGrid,
              icon: item.imageUrl ? "custom" : mode === "smp" ? "smp-space" : "sd-park",
            },
          ],
          correctIndexes: [1],
          timeLimitSec: 60,
        })),
      });
      router.push(`/host/${pin}`);
    } catch (err: unknown) {
      setHostError(err instanceof Error ? err.message : "Gagal membuat sesi Host.");
      setIsHosting(false);
    }
  };

  const correctCount = tiles.filter((v, idx) => v === idx).length;
  const elapsedSec = TIME_LIMIT_SEC - remainingSec;
  const score = Math.max(250, 1000 - moves * 10 + remainingSec * 8);

  // =========================================================================
  // SETUP SCREEN (Choose grid split, optional custom image, Solo vs Host PIN)
  // =========================================================================
  if (!started) {
    return (
      <div className="max-w-xl mx-auto">
        <div className="bg-white border-2 border-siqap-orange-dark rounded-3xl p-6 shadow-md space-y-5">
          <div>
            <span className="text-[11px] font-black uppercase tracking-wider text-siqap-orange-dark">
              {mode === "sd" ? "GAMES SD · PUZZLE GAMBAR (1 MENIT)" : "GAMES SMP · PUZZLE LEBIH SULIT (1 MENIT)"}
            </span>
            <h2 className="text-2xl font-black text-siqap-navy">{title}</h2>
            <p className="text-xs font-semibold text-siqap-muted mt-1">
              Atur jumlah potongan kotak &amp; gambar puzzle terlebih dahulu sebelum waktu 1 menit dimulai.
            </p>
          </div>

          {/* 1. Grid Split Options */}
          <div className="space-y-2">
            <label className="block text-xs font-black uppercase tracking-wider text-siqap-navy">
              1. Dipecah Jadi Berapa Bagian?
            </label>
            <div className="flex flex-wrap gap-2">
              {gridOptions.map((opt) => (
                <button
                  key={opt.size}
                  type="button"
                  onClick={() => handleGridChange(opt.size)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-black border-2 transition cursor-pointer ${
                    gridSize === opt.size
                      ? "bg-siqap-navy text-white border-siqap-orange shadow-sm"
                      : "bg-siqap-cream/60 text-siqap-navy border-siqap-border hover:border-siqap-orange"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Preview & Multi-Image Upload */}
          <div className="rounded-2xl bg-siqap-cream/70 border border-siqap-border p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black text-siqap-navy uppercase tracking-wider">
                2. Daftar Gambar Puzzle ({puzzleRounds.length} Ronde)
              </span>
              <div className="flex items-center gap-1.5">
                <label className="px-3 py-1.5 rounded-lg bg-siqap-orange hover:bg-siqap-orange-hover text-siqap-navy font-black text-xs inline-flex items-center gap-1.5 cursor-pointer transition">
                  {puzzleRounds.length > 1 || puzzleRounds[0]?.imageUrl ? (
                    <Plus className="w-3.5 h-3.5" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {puzzleRounds.length > 1 || puzzleRounds[0]?.imageUrl
                      ? "Tambah Gambar Lagi"
                      : "Upload Gambar (Bisa Banyak)"}
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      void handleUploadImages(e.target.files);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
            </div>

            {/* Grid of all puzzle rounds */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {puzzleRounds.map((item, idx) => (
                <div
                  key={item.id}
                  className="relative rounded-2xl overflow-hidden border-2 border-siqap-navy shadow-sm bg-siqap-navy group"
                >
                  <div className="relative aspect-square">
                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.imageUrl}
                        alt={item.label}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <svg viewBox={`0 0 ${fullSize} ${fullSize}`} className="w-full h-full block">
                        {mode === "sd" ? <SdArtworkContent /> : <SmpArtworkContent />}
                      </svg>
                    )}
                    <div
                      className="absolute inset-0 grid pointer-events-none"
                      style={{
                        gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
                        gridTemplateRows: `repeat(${gridSize}, minmax(0, 1fr))`,
                      }}
                    >
                      {Array.from({ length: totalTiles }).map((_, i) => (
                        <div key={i} className="border border-white/60" />
                      ))}
                    </div>
                    <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-siqap-navy/85 text-siqap-orange text-[10px] font-black">
                      #{idx + 1}
                    </span>
                    {(puzzleRounds.length > 1 || item.imageUrl) && (
                      <button
                        type="button"
                        onClick={() => handleRemoveRound(item.id)}
                        title="Hapus gambar ini"
                        className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-quiz-red text-white text-xs font-black flex items-center justify-center cursor-pointer shadow"
                      >
                        ×
                      </button>
                    )}
                  </div>
                  <div className="px-2 py-1 bg-siqap-navy text-white text-[10px] font-bold truncate text-center">
                    {item.label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {hostError && (
            <div className="p-3 rounded-xl bg-quiz-red/10 border border-quiz-red text-xs font-bold text-quiz-red-dark">
              {hostError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-siqap-border">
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
                onClick={handleStartSolo}
                className="px-4 py-3 rounded-2xl bg-siqap-cream hover:bg-siqap-sand border-2 border-siqap-navy text-siqap-navy font-black text-xs sm:text-sm inline-flex items-center space-x-1.5 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Main Sendiri (1 Menit)</span>
              </button>
              <button
                type="button"
                disabled={isHosting}
                onClick={() => void handleStartAsHost()}
                className="px-5 py-3 rounded-2xl bg-siqap-orange hover:bg-siqap-orange-hover disabled:opacity-60 text-siqap-navy font-black text-xs sm:text-sm inline-flex items-center space-x-1.5 shadow-lg cursor-pointer"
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
      </div>
    );
  }

  // =========================================================================
  // ALL ROUNDS FINISHED SUMMARY
  // =========================================================================
  if (allFinished) {
    return (
      <div className="max-w-lg mx-auto bg-white border-2 border-siqap-orange-dark rounded-3xl p-6 text-center space-y-4 shadow-md">
        <Trophy className="w-14 h-14 text-siqap-orange-dark mx-auto" />
        <h2 className="text-2xl font-black text-siqap-navy">
          Semua {puzzleRounds.length} Ronde Puzzle Selesai!
        </h2>
        <p className="text-sm font-bold text-siqap-muted">
          Total Skor: <span className="text-siqap-orange-dark font-black">{totalScore} pts</span>
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => setStarted(false)}
            className="px-4 py-2.5 rounded-xl bg-siqap-cream border border-siqap-border text-siqap-navy font-bold text-xs cursor-pointer"
          >
            ← Atur Gambar / Host
          </button>
          <button
            type="button"
            onClick={handleStartSolo}
            className="px-5 py-2.5 rounded-xl bg-siqap-orange hover:bg-siqap-orange-hover text-siqap-navy font-black text-xs inline-flex items-center space-x-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Main Lagi dari Ronde 1</span>
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // ACTIVE PLAY SCREEN (Clean — no upload/config controls while playing!)
  // =========================================================================
  return (
    <div className="max-w-lg mx-auto space-y-5">
      <div className="bg-white border-2 border-siqap-orange-dark rounded-3xl p-5 shadow-md space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-black uppercase tracking-wider text-siqap-orange-dark">
              {mode === "sd"
                ? `PUZZLE SD · RONDE ${roundIndex + 1}/${puzzleRounds.length} · ${gridSize}×${gridSize}`
                : `PUZZLE SMP · RONDE ${roundIndex + 1}/${puzzleRounds.length} · ${gridSize}×${gridSize}`}
            </span>
            <h2 className="text-xl font-black text-siqap-navy">{activeRound.label}</h2>
          </div>

          <div className="flex items-center space-x-2 text-xs font-black">
            <span
              className={`px-3 py-1.5 rounded-xl inline-flex items-center space-x-1 ${
                remainingSec <= 10 && !isSolved
                  ? "bg-quiz-red text-white animate-pulse"
                  : "bg-siqap-cream text-siqap-navy"
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{remainingSec} dtk</span>
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-siqap-navy text-white">
              {moves} langkah
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-siqap-muted font-semibold">
          <span>
            Tap 2 potongan gambar untuk menukarnya dalam 1 menit ({correctCount}/{totalTiles} tepat).
          </span>
          <button
            type="button"
            onClick={() => setShowHint((h) => !h)}
            className="inline-flex items-center space-x-1 text-siqap-orange-dark font-bold shrink-0 ml-2 cursor-pointer"
          >
            {showHint ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showHint ? "Tutup" : "Contoh"}</span>
          </button>
        </div>

        {showHint && (
          <div className="p-3 rounded-2xl bg-siqap-cream border border-siqap-border text-center space-y-2">
            <span className="text-[11px] font-bold text-siqap-muted block">
              Gambar utuh yang harus disusun:
            </span>
            <div className="w-40 h-40 mx-auto rounded-2xl overflow-hidden border-2 border-siqap-navy shadow-md">
              {customImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={customImageUrl}
                  alt="Contoh gambar puzzle"
                  className="w-full h-full object-cover"
                />
              ) : (
                <svg viewBox={`0 0 ${fullSize} ${fullSize}`} className="w-full h-full block">
                  {mode === "sd" ? <SdArtworkContent /> : <SmpArtworkContent />}
                </svg>
              )}
            </div>
          </div>
        )}

        {/* Sliced Single-Image Puzzle Board */}
        <div
          className={`grid mx-auto max-w-[420px] rounded-2xl overflow-hidden border-4 border-siqap-navy bg-siqap-navy shadow-xl transition-all duration-500 ${
            isSolved ? "gap-0" : gridSize >= 5 ? "gap-1 p-1" : "gap-1.5 p-1.5"
          }`}
          style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
        >
          {tiles.map((tileVal, pos) => {
            const origRow = Math.floor(tileVal / gridSize);
            const origCol = tileVal % gridSize;
            const posX = (origCol / (gridSize - 1)) * 100;
            const posY = (origRow / (gridSize - 1)) * 100;
            const isSelected = selectedPos === pos;

            return (
              <motion.button
                key={`${pos}-${tileVal}`}
                type="button"
                layout
                disabled={isSolved || isTimeUp}
                whileHover={!isSolved && !isTimeUp ? { scale: 1.03 } : undefined}
                whileTap={!isSolved && !isTimeUp ? { scale: 0.95 } : undefined}
                onClick={() => handleTileClick(pos)}
                aria-label={`Potongan gambar ${tileVal + 1}`}
                className={`relative aspect-square overflow-hidden cursor-pointer select-none transition ${
                  isSolved ? "rounded-none" : gridSize >= 5 ? "rounded" : "rounded-lg"
                } ${isSelected ? "ring-4 ring-siqap-orange z-10 scale-[1.03]" : ""}`}
                style={
                  customImageUrl
                    ? {
                        backgroundImage: `url("${customImageUrl}")`,
                        backgroundSize: `${gridSize * 100}% ${gridSize * 100}%`,
                        backgroundPosition: `${posX}% ${posY}%`,
                        backgroundRepeat: "no-repeat",
                      }
                    : undefined
                }
              >
                {!customImageUrl && (
                  <svg
                    viewBox={`${origCol * tileSize} ${origRow * tileSize} ${tileSize} ${tileSize}`}
                    className="w-full h-full block"
                  >
                    {mode === "sd" ? <SdArtworkContent /> : <SmpArtworkContent />}
                  </svg>
                )}

                {showHint && !isSolved && (
                  <span className="absolute top-0.5 left-0.5 px-1 py-0.5 rounded bg-siqap-navy/80 text-white text-[9px] font-black leading-none">
                    {tileVal + 1}
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>

        {isSolved && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-4 rounded-2xl bg-quiz-green/15 border-2 border-quiz-green text-center space-y-2.5"
          >
            <div className="inline-flex items-center space-x-2 text-siqap-navy font-black text-lg">
              <Trophy className="w-5 h-5 text-siqap-orange-dark" />
              <span>Gambar Utuh Tersusun! +{score} pts</span>
            </div>
            <p className="text-xs font-semibold text-siqap-muted">
              Selesai dalam {moves} langkah dan {elapsedSec} detik (sisa {remainingSec} dtk).
            </p>
            {puzzleRounds.length > 1 && (
              <button
                type="button"
                onClick={() => handleNextRound(score)}
                className="px-5 py-2.5 rounded-xl bg-siqap-navy hover:bg-siqap-navy-dark text-white font-black text-xs cursor-pointer"
              >
                {roundIndex + 1 >= puzzleRounds.length
                  ? "Lihat Total Skor Akhir →"
                  : `Lanjut Ronde #${roundIndex + 2} →`}
              </button>
            )}
          </motion.div>
        )}

        {isTimeUp && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-4 rounded-2xl bg-quiz-red/10 border-2 border-quiz-red text-center space-y-2.5"
          >
            <div className="inline-flex items-center space-x-2 text-quiz-red-dark font-black text-base">
              <AlertTriangle className="w-5 h-5" />
              <span>Waktu 1 Menit Habis! ({correctCount}/{totalTiles} keping tepat)</span>
            </div>
            <p className="text-xs font-semibold text-siqap-muted">
              Klik Acak Ulang untuk mencoba lagi, atau lanjut ke ronde berikutnya!
            </p>
            {puzzleRounds.length > 1 && (
              <button
                type="button"
                onClick={() => handleNextRound(0)}
                className="px-5 py-2 rounded-xl bg-siqap-navy text-white font-black text-xs cursor-pointer"
              >
                {roundIndex + 1 >= puzzleRounds.length
                  ? "Lihat Total Skor Akhir →"
                  : `Lanjut Ronde #${roundIndex + 2} →`}
              </button>
            )}
          </motion.div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={() => setStarted(false)}
            className="px-4 py-2.5 rounded-xl bg-siqap-cream hover:bg-siqap-sand border border-siqap-border text-siqap-navy font-bold text-xs cursor-pointer"
          >
            ← Atur Ulang / Host
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="px-4 py-2.5 rounded-xl bg-siqap-orange hover:bg-siqap-orange-hover text-siqap-navy font-black text-xs inline-flex items-center space-x-1.5 shadow-sm cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Acak Ulang (1 Menit)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
