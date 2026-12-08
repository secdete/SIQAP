"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, RotateCcw, Send } from "lucide-react";

const PAIR_COLORS = [
  {
    stroke: "#C93C42", // quiz-red
    badgeBg: "bg-quiz-red text-white",
    ring: "border-quiz-red bg-quiz-red/10",
    dot: "bg-quiz-red border-white",
  },
  {
    stroke: "#F5B031", // quiz-yellow
    badgeBg: "bg-quiz-yellow text-siqap-navy-dark",
    ring: "border-quiz-yellow bg-quiz-yellow/15",
    dot: "bg-quiz-yellow border-white",
  },
  {
    stroke: "#2DB87A", // quiz-green
    badgeBg: "bg-quiz-green text-siqap-navy-dark",
    ring: "border-quiz-green bg-quiz-green/15",
    dot: "bg-quiz-green border-white",
  },
  {
    stroke: "#6F52E0", // quiz-purple
    badgeBg: "bg-quiz-purple text-white",
    ring: "border-quiz-purple bg-quiz-purple/15",
    dot: "bg-quiz-purple border-white",
  },
  {
    stroke: "#FC8235", // siqap-orange
    badgeBg: "bg-siqap-orange text-siqap-navy",
    ring: "border-siqap-orange bg-siqap-orange/15",
    dot: "bg-siqap-orange border-white",
  },
  {
    stroke: "#1E1240", // siqap-navy
    badgeBg: "bg-siqap-navy text-white",
    ring: "border-siqap-navy bg-siqap-navy/10",
    dot: "bg-siqap-navy border-white",
  },
];

const RIGHT_LABELS = ["A", "B", "C", "D", "E", "F"];

interface Point {
  x: number;
  y: number;
}

interface MatchingBoardProps {
  questionKey: string | number;
  leftItems: string[];
  leftIcons?: string[];
  rightItems: string[];
  disabled?: boolean;
  onSubmit: (mapping: number[]) => void;
}

/**
 * Interactive draw-a-line matching quiz board.
 * Supports both pointer drag (draw a live curved SVG line from left dot to
 * right card) and tap-left-then-tap-right for effortless mobile play.
 */
export function MatchingBoard({
  questionKey,
  leftItems,
  leftIcons,
  rightItems,
  disabled = false,
  onSubmit,
}: MatchingBoardProps) {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const leftDotRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const rightDotRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const rightCardRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // connections[leftIdx] = rightIdx
  const [connections, setConnections] = useState<Record<number, number>>({});
  const [selectedLeft, setSelectedLeft] = useState<number | null>(null);
  const [draggingFrom, setDraggingFrom] = useState<number | null>(null);
  const [dragPointer, setDragPointer] = useState<Point | null>(null);
  const [leftPoints, setLeftPoints] = useState<Point[]>([]);
  const [rightPoints, setRightPoints] = useState<Point[]>([]);

  // Reset state whenever a new question appears
  useEffect(() => {
    setConnections({});
    setSelectedLeft(null);
    setDraggingFrom(null);
    setDragPointer(null);
  }, [questionKey]);

  const measureDots = useCallback(() => {
    const board = boardRef.current;
    if (!board) return;
    const boardRect = board.getBoundingClientRect();

    const measure = (els: (HTMLSpanElement | null)[], count: number): Point[] =>
      Array.from({ length: count }, (_, idx) => {
        const el = els[idx];
        if (!el) return { x: 0, y: 0 };
        const r = el.getBoundingClientRect();
        return {
          x: r.left - boardRect.left + r.width / 2,
          y: r.top - boardRect.top + r.height / 2,
        };
      });

    setLeftPoints(measure(leftDotRefs.current, leftItems.length));
    setRightPoints(measure(rightDotRefs.current, rightItems.length));
  }, [leftItems.length, rightItems.length]);

  useEffect(() => {
    measureDots();
    const board = boardRef.current;
    if (!board || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measureDots());
    ro.observe(board);
    window.addEventListener("resize", measureDots);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measureDots);
    };
  }, [measureDots, questionKey]);

  const connectPair = useCallback((leftIdx: number, rightIdx: number) => {
    setConnections((prev) => {
      const next: Record<number, number> = {};
      // Ensure 1-to-1 bijection: remove any previous left using this rightIdx
      for (const [k, v] of Object.entries(prev)) {
        const lk = Number(k);
        if (lk !== leftIdx && v !== rightIdx) {
          next[lk] = v;
        }
      }
      next[leftIdx] = rightIdx;
      return next;
    });
    setSelectedLeft(null);
  }, []);

  const handleLeftPointerDown = (leftIdx: number, e: React.PointerEvent) => {
    if (disabled) return;
    const board = boardRef.current;
    if (!board) return;
    measureDots();
    const rect = board.getBoundingClientRect();
    setSelectedLeft(leftIdx);
    setDraggingFrom(leftIdx);
    setDragPointer({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  const handleBoardPointerMove = (e: React.PointerEvent) => {
    if (draggingFrom === null || disabled) return;
    const board = boardRef.current;
    if (!board) return;
    const rect = board.getBoundingClientRect();
    setDragPointer({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  const handleBoardPointerUp = (e: React.PointerEvent) => {
    if (draggingFrom === null || disabled) return;
    const hitRight = rightCardRefs.current.findIndex((card) => {
      if (!card) return false;
      const r = card.getBoundingClientRect();
      return (
        e.clientX >= r.left - 16 &&
        e.clientX <= r.right + 16 &&
        e.clientY >= r.top - 10 &&
        e.clientY <= r.bottom + 10
      );
    });
    if (hitRight !== -1) {
      connectPair(draggingFrom, hitRight);
    }
    setDraggingFrom(null);
    setDragPointer(null);
  };

  const handleRightClick = (rightIdx: number) => {
    if (disabled) return;
    if (selectedLeft !== null) {
      connectPair(selectedLeft, rightIdx);
    }
  };

  const connectedCount = Object.keys(connections).length;
  const allConnected = connectedCount === leftItems.length && leftItems.length > 0;

  const handleSubmit = () => {
    if (disabled || !allConnected) return;
    const mapping = leftItems.map((_, idx) => connections[idx] ?? 0);
    onSubmit(mapping);
  };

  const makeCurve = (p1: Point, p2: Point) => {
    const dx = Math.max(Math.abs(p2.x - p1.x) * 0.5, 28);
    return `M ${p1.x} ${p1.y} C ${p1.x + dx} ${p1.y}, ${p2.x - dx} ${p2.y}, ${p2.x} ${p2.y}`;
  };

  const rightOwner = (rightIdx: number): number | null => {
    for (const [k, v] of Object.entries(connections)) {
      if (v === rightIdx) return Number(k);
    }
    return null;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs font-bold text-siqap-muted px-1">
        <span>Tarik garis dari kiri ke kanan (atau tap kiri lalu tap kanan)</span>
        {connectedCount > 0 && !disabled && (
          <button
            type="button"
            onClick={() => {
              setConnections({});
              setSelectedLeft(null);
            }}
            className="inline-flex items-center space-x-1 text-siqap-orange-dark hover:underline cursor-pointer shrink-0 ml-2"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Ulangi</span>
          </button>
        )}
      </div>

      {/* Interactive Board with SVG Lines Overlay */}
      <div
        ref={boardRef}
        onPointerMove={handleBoardPointerMove}
        onPointerUp={handleBoardPointerUp}
        onPointerCancel={() => {
          setDraggingFrom(null);
          setDragPointer(null);
        }}
        className="relative grid grid-cols-2 gap-8 sm:gap-12 select-none touch-none py-1"
      >
        {/* SVG Lines Layer */}
        <svg
          className="pointer-events-none absolute inset-0 w-full h-full z-10 overflow-visible"
          aria-hidden="true"
        >
          {Object.entries(connections).map(([leftKey, rightIdx]) => {
            const leftIdx = Number(leftKey);
            const p1 = leftPoints[leftIdx];
            const p2 = rightPoints[rightIdx];
            if (!p1 || !p2) return null;
            const color = PAIR_COLORS[leftIdx % PAIR_COLORS.length].stroke;
            return (
              <motion.path
                key={`line-${leftIdx}-${rightIdx}`}
                d={makeCurve(p1, p2)}
                fill="none"
                stroke={color}
                strokeWidth="4.5"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0.4 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.25, ease: "easeOut" }}
              />
            );
          })}

          {draggingFrom !== null && dragPointer && leftPoints[draggingFrom] && (
            <path
              d={makeCurve(leftPoints[draggingFrom], dragPointer)}
              fill="none"
              stroke={PAIR_COLORS[draggingFrom % PAIR_COLORS.length].stroke}
              strokeWidth="4"
              strokeDasharray="7 6"
              strokeLinecap="round"
            />
          )}
        </svg>

        {/* Left Column */}
        <div className="space-y-3 relative z-20">
          {leftItems.map((text, idx) => {
            const style = PAIR_COLORS[idx % PAIR_COLORS.length];
            const isSelected = selectedLeft === idx;
            const isConnected = connections[idx] !== undefined;
            return (
              <motion.button
                key={`left-${idx}`}
                type="button"
                disabled={disabled}
                onPointerDown={(e) => handleLeftPointerDown(idx, e)}
                whileTap={!disabled ? { scale: 0.97 } : undefined}
                className={`relative w-full min-h-[60px] px-3 py-3 pr-5 rounded-2xl border-2 text-left flex items-center space-x-2.5 shadow-sm transition cursor-grab active:cursor-grabbing ${
                  isSelected
                    ? "border-siqap-orange bg-siqap-cream ring-2 ring-siqap-orange/40"
                    : isConnected
                      ? style.ring
                      : "bg-white border-siqap-border hover:border-siqap-orange-dark"
                } ${disabled ? "opacity-65 cursor-not-allowed" : ""}`}
              >
                <span
                  className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${style.badgeBg}`}
                >
                  {idx + 1}
                </span>
                {leftIcons?.[idx] ? (
                  leftIcons[idx].startsWith("data:") || leftIcons[idx].startsWith("http") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={leftIcons[idx]}
                      alt={text}
                      className="w-16 h-16 rounded-xl border border-siqap-border object-contain bg-siqap-cream shrink-0 pointer-events-none"
                    />
                  ) : (
                    <span className="text-2xl shrink-0">{leftIcons[idx]}</span>
                  )
                ) : null}
                {(!leftIcons?.[idx] || !/^Gambar #\d+$/.test(text.trim())) && (
                  <span className="text-xs sm:text-sm font-bold text-siqap-navy leading-snug flex-1">
                    {text}
                  </span>
                )}
                {/* Right-edge anchor dot */}
                <span
                  ref={(el) => {
                    leftDotRefs.current[idx] = el;
                  }}
                  className={`absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 shadow-md ${style.dot}`}
                />
              </motion.button>
            );
          })}
        </div>

        {/* Right Column (Shuffled) */}
        <div className="space-y-3 relative z-20">
          {rightItems.map((text, idx) => {
            const ownerLeft = rightOwner(idx);
            const ownerStyle =
              ownerLeft !== null ? PAIR_COLORS[ownerLeft % PAIR_COLORS.length] : null;
            return (
              <motion.button
                key={`right-${idx}`}
                ref={(el) => {
                  rightCardRefs.current[idx] = el;
                }}
                type="button"
                disabled={disabled}
                onClick={() => handleRightClick(idx)}
                whileTap={!disabled ? { scale: 0.97 } : undefined}
                className={`relative w-full min-h-[60px] px-3 py-3 pl-5 rounded-2xl border-2 text-left flex items-center space-x-2.5 shadow-sm transition cursor-pointer ${
                  ownerStyle
                    ? ownerStyle.ring
                    : selectedLeft !== null
                      ? "bg-white border-siqap-orange/70 hover:bg-siqap-cream"
                      : "bg-white border-siqap-border"
                } ${disabled ? "opacity-65 cursor-not-allowed" : ""}`}
              >
                {/* Left-edge anchor dot */}
                <span
                  ref={(el) => {
                    rightDotRefs.current[idx] = el;
                  }}
                  className={`absolute -left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 shadow-md ${
                    ownerStyle ? ownerStyle.dot : "bg-siqap-navy border-white"
                  }`}
                />
                <span className="w-7 h-7 rounded-lg bg-siqap-navy/10 text-siqap-navy flex items-center justify-center text-xs font-black shrink-0">
                  {RIGHT_LABELS[idx % RIGHT_LABELS.length]}
                </span>
                <span className="text-xs sm:text-sm font-bold text-siqap-navy leading-snug flex-1">
                  {text}
                </span>
                {ownerStyle && (
                  <CheckCircle2 className="w-4 h-4 text-siqap-navy shrink-0" />
                )}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Submit Matching Answer Button */}
      <motion.button
        type="button"
        disabled={disabled || !allConnected}
        onClick={handleSubmit}
        whileHover={!disabled && allConnected ? { scale: 1.02 } : undefined}
        whileTap={!disabled && allConnected ? { scale: 0.97 } : undefined}
        className="w-full h-[54px] rounded-2xl bg-siqap-orange hover:bg-siqap-orange-hover disabled:bg-siqap-border disabled:text-siqap-muted text-siqap-navy font-black text-base flex items-center justify-center space-x-2 shadow-lg transition cursor-pointer disabled:cursor-not-allowed"
      >
        <Send className="w-5 h-5" />
        <span>
          {disabled
            ? "Jawaban Terkirim!"
            : allConnected
              ? "Kirim Jawaban Tarik Garis"
              : `Hubungkan Semua Pasangan (${connectedCount}/${leftItems.length})`}
        </span>
      </motion.button>
    </div>
  );
}
