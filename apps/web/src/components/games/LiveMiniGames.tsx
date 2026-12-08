"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { sounds } from "@/lib/sound";

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function LivePuzzleArtwork({ theme }: { theme: string }) {
  if (theme === "smp-space") {
    return (
      <>
        <rect width="400" height="400" fill="#1E1240" />
        <circle cx="68" cy="72" r="42" fill="#FC8235" stroke="#F5B031" strokeWidth="6" />
        <g transform="translate(310, 96) rotate(-18)">
          <ellipse cx="0" cy="0" rx="68" ry="18" fill="none" stroke="#FFA566" strokeWidth="9" />
          <circle cx="0" cy="0" r="36" fill="#F5B031" />
        </g>
        <g transform="translate(96, 296)">
          <circle cx="0" cy="0" r="56" fill="#0EA5E9" stroke="#E0F2FE" strokeWidth="4" />
          <path d="M-34 -24 Q-10 -40 16 -22 Q26 -4 6 12 Q-18 18 -36 -2 Z" fill="#2DB87A" />
        </g>
        <g transform="translate(212, 206) rotate(-38)">
          <polygon points="-14,56 0,94 14,56" fill="#F5B031" />
          <path d="M0 -64 C28 -36 30 16 24 56 H-24 C-30 16 -28 -36 0 -64 Z" fill="#FFF7F2" stroke="#1E1240" strokeWidth="4" />
          <circle cx="0" cy="10" r="14" fill="#38BDF8" stroke="#1E1240" strokeWidth="4" />
        </g>
        <g transform="translate(316, 310)">
          <ellipse cx="0" cy="0" rx="46" ry="18" fill="none" stroke="#2DB87A" strokeWidth="4" transform="rotate(30)" />
          <ellipse cx="0" cy="0" rx="46" ry="18" fill="none" stroke="#6F52E0" strokeWidth="4" transform="rotate(-30)" />
          <circle cx="0" cy="0" r="10" fill="#FFF7F2" />
        </g>
      </>
    );
  }
  return (
    <>
      <rect width="300" height="300" fill="#7DD3FC" />
      <path d="M35 170 A115 115 0 0 1 265 170" fill="none" stroke="#EF4444" strokeWidth="12" />
      <path d="M53 170 A97 97 0 0 1 247 170" fill="none" stroke="#F5B031" strokeWidth="12" />
      <path d="M71 170 A79 79 0 0 1 229 170" fill="none" stroke="#2DB87A" strokeWidth="12" />
      <circle cx="54" cy="52" r="28" fill="#F5B031" stroke="#B45309" strokeWidth="4" />
      <polygon points="0,205 75,118 155,205" fill="#16A34A" />
      <polygon points="115,205 208,108 300,205" fill="#15803D" />
      <rect x="0" y="196" width="300" height="104" fill="#2DB87A" />
      <rect x="82" y="168" width="90" height="70" rx="6" fill="#FFF7F2" stroke="#1E1240" strokeWidth="3.5" />
      <polygon points="72,172 127,126 182,172" fill="#FC8235" stroke="#1E1240" strokeWidth="3.5" />
      <rect x="114" y="200" width="26" height="38" fill="#B45309" />
      <path d="M195 196 Q230 235 205 300 L300 300 L300 196 Z" fill="#38BDF8" />
    </>
  );
}

/**
 * Live multiplayer sliced-image Puzzle for `/play/[pin]`.
 * Calls `onSolved()` immediately once all pieces are in order.
 */
export function LivePuzzleBoard({
  questionKey,
  gridSize,
  theme,
  imageUrl,
  disabled,
  onSolved,
}: {
  questionKey: number;
  gridSize: 3 | 4;
  theme: string;
  imageUrl?: string;
  disabled: boolean;
  onSolved: () => void;
}) {
  const total = gridSize * gridSize;
  const fullSize = theme === "smp-space" ? 400 : 300;
  const tileSize = fullSize / gridSize;

  const [tiles, setTiles] = useState<number[]>(() => {
    const arr = shuffleArray(Array.from({ length: total }, (_, i) => i));
    if (arr.every((v, idx) => v === idx)) [arr[0], arr[1]] = [arr[1], arr[0]];
    return arr;
  });
  const [selected, setSelected] = useState<number | null>(null);
  const [solved, setSolved] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    const arr = shuffleArray(Array.from({ length: total }, (_, i) => i));
    if (arr.every((v, idx) => v === idx)) [arr[0], arr[1]] = [arr[1], arr[0]];
    setTiles(arr);
    setSelected(null);
    setSolved(false);
    setShowPreview(false);
  }, [questionKey, total]);

  const handleTap = (pos: number) => {
    if (disabled || solved) return;
    if (selected === null) {
      sounds.tap();
      setSelected(pos);
      return;
    }
    if (selected === pos) {
      setSelected(null);
      return;
    }
    sounds.tap();
    const next = [...tiles];
    [next[selected], next[pos]] = [next[pos], next[selected]];
    setTiles(next);
    setSelected(null);

    if (next.every((val, idx) => val === idx)) {
      setSolved(true);
      onSolved();
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-siqap-muted">
          Tap 2 potongan gambar untuk menukar posisi hingga menjadi 1 gambar utuh!
        </p>
        <button
          type="button"
          onClick={() => setShowPreview((p) => !p)}
          className="px-2.5 py-1 rounded-lg bg-siqap-cream border border-siqap-border text-[11px] font-black text-siqap-navy shrink-0 cursor-pointer"
        >
          {showPreview ? "Tutup Contoh" : "Lihat Contoh"}
        </button>
      </div>

      {showPreview && (
        <div className="w-28 h-28 mx-auto rounded-xl overflow-hidden border-2 border-siqap-navy shadow-md bg-siqap-navy">
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt="Contoh gambar puzzle" className="w-full h-full object-cover" />
          ) : (
            <svg viewBox={`0 0 ${fullSize} ${fullSize}`} className="w-full h-full block">
              <LivePuzzleArtwork theme={theme} />
            </svg>
          )}
        </div>
      )}

      <div
        className={`grid mx-auto max-w-[360px] rounded-2xl overflow-hidden border-4 border-siqap-navy bg-siqap-navy shadow-xl ${
          solved ? "gap-0" : "gap-1.5 p-1.5"
        }`}
        style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
      >
        {tiles.map((val, pos) => {
          const origRow = Math.floor(val / gridSize);
          const origCol = val % gridSize;
          const posX = (origCol / (gridSize - 1)) * 100;
          const posY = (origRow / (gridSize - 1)) * 100;
          return (
            <motion.button
              key={`${pos}-${val}`}
              type="button"
              layout
              disabled={disabled || solved}
              onClick={() => handleTap(pos)}
              className={`aspect-square overflow-hidden cursor-pointer ${
                solved ? "rounded-none" : "rounded-lg"
              } ${selected === pos ? "ring-4 ring-siqap-orange z-10 scale-[1.03]" : ""}`}
              style={
                imageUrl
                  ? {
                      backgroundImage: `url("${imageUrl}")`,
                      backgroundSize: `${gridSize * 100}% ${gridSize * 100}%`,
                      backgroundPosition: `${posX}% ${posY}%`,
                      backgroundRepeat: "no-repeat",
                    }
                  : undefined
              }
            >
              {!imageUrl && (
                <svg
                  viewBox={`${origCol * tileSize} ${origRow * tileSize} ${tileSize} ${tileSize}`}
                  className="w-full h-full block"
                >
                  <LivePuzzleArtwork theme={theme} />
                </svg>
              )}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Live multiplayer Genially-style 2-phase Memory Quiz for `/play/[pin]`:
 * Phase 1 (Memorize): Shows one full image for `memorizeSec` seconds while hiding
 * the question & choices.
 * Phase 2 (Answer): Hides the image completely and reveals the question + 4 A/B/C/D options.
 */
export function LiveMemoryQuiz({
  questionText,
  imageUrl,
  options,
  memorizeSec,
  elapsedSec,
  selectedOption,
  disabled,
  onSelectOption,
}: {
  questionText: string;
  imageUrl?: string;
  options: string[];
  memorizeSec: number;
  elapsedSec: number;
  selectedOption: number | null;
  disabled: boolean;
  onSelectOption: (idx: number) => void;
}) {
  const remainingMemorize = Math.max(memorizeSec - elapsedSec, 0);
  const isMemorizing = remainingMemorize > 0 && !disabled;
  const pct = Math.max(0, Math.min(100, (remainingMemorize / Math.max(memorizeSec, 1)) * 100));

  const choiceStyles = [
    { label: "A", shape: "▲", bg: "bg-quiz-red text-white border-quiz-red" },
    { label: "B", shape: "◆", bg: "bg-quiz-yellow text-siqap-navy-dark border-quiz-yellow" },
    { label: "C", shape: "●", bg: "bg-quiz-green text-siqap-navy-dark border-quiz-green" },
    { label: "D", shape: "■", bg: "bg-quiz-purple text-white border-quiz-purple" },
  ];

  if (isMemorizing) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="rounded-3xl bg-white border-2 border-siqap-orange p-4 sm:p-5 shadow-lg space-y-3 text-center"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="px-3 py-1 rounded-full bg-siqap-orange text-siqap-navy text-xs font-black uppercase tracking-wider">
            Hafalkan Gambar Ini!
          </span>
          <span className="text-lg font-black text-quiz-red tabular-nums">
            {remainingMemorize} dtk
          </span>
        </div>

        <div className="h-2 w-full rounded-full bg-siqap-cream overflow-hidden">
          <div
            className="h-full bg-siqap-orange transition-all duration-500 ease-linear"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="rounded-2xl overflow-hidden border-2 border-siqap-navy bg-siqap-cream flex items-center justify-center min-h-[200px]">
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageUrl}
              alt="Gambar untuk dihafal"
              className="max-h-72 w-full object-contain"
            />
          ) : (
            <svg viewBox="0 0 300 300" className="w-60 h-60 block">
              <LivePuzzleArtwork theme="sd-park" />
            </svg>
          )}
        </div>

        <p className="text-xs font-bold text-siqap-muted">
          Perhatikan detail warna, jumlah benda, dan posisinya. Gambar akan segera ditutup!
        </p>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4"
    >
      <div className="rounded-2xl bg-siqap-navy text-white px-4 py-3 border-2 border-siqap-orange shadow-md space-y-1">
        <span className="inline-block text-[10px] font-black uppercase tracking-widest text-siqap-orange">
          Gambar Ditutup · Jawab dari Ingatanmu!
        </span>
        <h2 className="text-lg sm:text-xl font-extrabold leading-snug">{questionText}</h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {options.map((optText, idx) => {
          const st = choiceStyles[idx % choiceStyles.length];
          const isSelected = selectedOption === idx;
          return (
            <motion.button
              key={`mem-opt-${idx}`}
              type="button"
              disabled={disabled}
              whileTap={!disabled ? { scale: 0.96 } : undefined}
              onClick={() => {
                sounds.tap();
                onSelectOption(idx);
              }}
              className={`min-h-[60px] px-4 py-3.5 rounded-2xl border-2 flex items-center space-x-3 text-left font-extrabold shadow-md cursor-pointer transition ${
                st.bg
              } ${
                isSelected
                  ? "ring-4 ring-siqap-orange scale-[1.02]"
                  : disabled
                    ? "opacity-55 cursor-not-allowed"
                    : "hover:brightness-105"
              }`}
            >
              <span className="w-8 h-8 rounded-xl bg-black/15 flex items-center justify-center text-sm font-black shrink-0">
                {st.shape}
              </span>
              <span className="text-sm sm:text-base leading-snug">{optText}</span>
            </motion.button>
          );
        })}
      </div>
    </motion.div>
  );
}
