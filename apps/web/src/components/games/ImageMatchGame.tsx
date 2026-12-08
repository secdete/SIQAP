"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import confetti from "canvas-confetti";
import { RotateCcw, Trophy, Clock, Play, KeyRound, Loader2 } from "lucide-react";
import { SD_IMAGE_MATCH_DATA } from "./games-data";
import { QUESTION_COUNT_OPTIONS } from "./subject-question-bank";
import { sounds } from "@/lib/sound";
import { launchArenaAsHost } from "@/lib/host-arena";

const TIME_PER_Q = 15;

interface AnswerRecord {
  questionIndex: number;
  selectedIndex: number | null;
  isCorrect: boolean;
}

/**
 * "Mencocokkan Soal dengan Gambar" for SD:
 * 15-second timer per question, 0 points on timeout, advances immediately on
 * answer, and shows full results + review at the end.
 */
export function ImageMatchGame({ onBack }: { onBack: () => void }) {
  const router = useRouter();
  const [started, setStarted] = useState(false);
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [isHosting, setIsHosting] = useState(false);
  const [hostError, setHostError] = useState<string | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TIME_PER_Q);
  const [score, setScore] = useState(0);
  const [records, setRecords] = useState<AnswerRecord[]>([]);
  const [finished, setFinished] = useState(false);

  const questions = useMemo(
    () =>
      Array.from({ length: questionCount }, (_, idx) => {
        const base = SD_IMAGE_MATCH_DATA[idx % SD_IMAGE_MATCH_DATA.length];
        const tag =
          idx >= SD_IMAGE_MATCH_DATA.length
            ? ` (Latihan #${Math.floor(idx / SD_IMAGE_MATCH_DATA.length) + 1})`
            : "";
        return {
          ...base,
          prompt: `${base.prompt}${tag}`,
        };
      }),
    [questionCount]
  );

  const currentQ = questions[currentIdx] || questions[0];

  const advance = (selectedIndex: number | null) => {
    const isCorrect = selectedIndex === currentQ.correctIndex;
    const earned = isCorrect ? Math.round(500 + (timeLeft / TIME_PER_Q) * 500) : 0;

    setScore((s) => s + earned);
    setRecords((prev) => [...prev, { questionIndex: currentIdx, selectedIndex, isCorrect }]);

    if (currentIdx + 1 >= questions.length) {
      setFinished(true);
      sounds.podium();
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
    } else {
      setCurrentIdx((i) => i + 1);
      setTimeLeft(TIME_PER_Q);
    }
  };

  useEffect(() => {
    if (!started || finished) return;
    if (timeLeft <= 0) {
      advance(null);
      return;
    }
    const timer = setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, timeLeft, finished, currentIdx]);

  const handleRestart = () => {
    setCurrentIdx(0);
    setTimeLeft(TIME_PER_Q);
    setScore(0);
    setRecords([]);
    setFinished(false);
  };

  const handleStartAsHost = async () => {
    setHostError(null);
    setIsHosting(true);
    try {
      const pin = await launchArenaAsHost({
        title: `Cocokkan Soal & Gambar SD (${questionCount} Soal)`,
        description: `Sesi Live Cocokkan Gambar SD berisi ${questionCount} soal visual.`,
        questions: questions.map((q) => ({
          type: "image_match",
          text: q.prompt,
          options: q.options.map((o) => ({ text: o.label, icon: o.emoji })),
          correctIndexes: [q.correctIndex],
          timeLimitSec: TIME_PER_Q,
          explanation: q.explanation,
        })),
      });
      router.push(`/host/${pin}`);
    } catch (err: unknown) {
      setHostError(err instanceof Error ? err.message : "Gagal membuat sesi Host.");
      setIsHosting(false);
    }
  };

  if (!started) {
    return (
      <div className="max-w-xl mx-auto bg-white border-2 border-siqap-orange-dark rounded-3xl p-6 shadow-md space-y-5">
        <div>
          <span className="text-[11px] font-black uppercase tracking-wider text-siqap-orange-dark">
            GAMES SD · COCOKKAN SOAL &amp; GAMBAR
          </span>
          <h2 className="text-2xl font-black text-siqap-navy">
            Cocokkan Soal dengan Gambar
          </h2>
          <p className="text-xs font-semibold text-siqap-muted mt-1">
            Baca petunjuk soal lalu pilih gambar yang paling sesuai dalam 15 detik per soal. Pilih jumlah soal lalu mulai sendiri atau jadi Host!
          </p>
        </div>

        <div className="space-y-2.5">
          <label className="block text-xs font-black uppercase tracking-wider text-siqap-navy">
            Pilih Jumlah Soal (5 – 100 Soal)
          </label>
          <div className="flex flex-wrap gap-2">
            {QUESTION_COUNT_OPTIONS.map((cnt) => {
              const active = questionCount === cnt;
              return (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setQuestionCount(cnt)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black border-2 transition cursor-pointer ${
                    active
                      ? "bg-siqap-orange text-siqap-navy border-siqap-navy shadow-sm"
                      : "bg-white text-siqap-navy border-siqap-border hover:border-siqap-orange"
                  }`}
                >
                  {cnt} Soal
                </button>
              );
            })}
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
              onClick={() => {
                handleRestart();
                setStarted(true);
              }}
              className="px-4 py-3 rounded-2xl bg-siqap-cream hover:bg-siqap-sand border-2 border-siqap-navy text-siqap-navy font-black text-xs sm:text-sm inline-flex items-center space-x-1.5 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Main Sendiri ({questionCount} Soal)</span>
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
    );
  }

  if (finished) {
    const correctCount = records.filter((r) => r.isCorrect).length;
    return (
      <div className="max-w-lg mx-auto bg-white border-2 border-siqap-orange-dark rounded-3xl p-6 shadow-md space-y-5">
        <div className="text-center space-y-2">
          <Trophy className="w-10 h-10 text-siqap-orange-dark mx-auto" />
          <h2 className="text-2xl font-black text-siqap-navy">Selesai!</h2>
          <p className="text-3xl font-black text-siqap-orange-dark">{score} poin</p>
          <p className="text-xs font-bold text-siqap-muted">
            Benar {correctCount} dari {questions.length} soal
          </p>
        </div>

        <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
          {records.map((rec, i) => {
            const q = questions[rec.questionIndex];
            const picked = rec.selectedIndex !== null ? q.options[rec.selectedIndex] : null;
            const correct = q.options[q.correctIndex];
            return (
              <div
                key={i}
                className="p-3.5 rounded-2xl bg-siqap-cream border border-siqap-border text-xs space-y-1"
              >
                <div className="flex items-center justify-between font-bold">
                  <span className="text-siqap-muted">SOAL {i + 1}</span>
                  <span className={rec.isCorrect ? "text-quiz-green-dark" : "text-quiz-red"}>
                    {rec.isCorrect ? "Benar ✓" : "Salah ✗"}
                  </span>
                </div>
                <p className="font-bold text-siqap-navy">{q.prompt}</p>
                <p className="text-siqap-muted">
                  Jawabanmu:{" "}
                  <strong className="text-siqap-navy">
                    {picked ? `${picked.emoji} ${picked.label}` : "Tidak menjawab"}
                  </strong>{" "}
                  · Kunci:{" "}
                  <strong className="text-siqap-orange-dark">
                    {correct.emoji} {correct.label}
                  </strong>
                </p>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2.5 rounded-xl bg-siqap-cream border border-siqap-border text-siqap-navy font-bold text-xs cursor-pointer"
          >
            ← Pilih Game Lain
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="px-4 py-2.5 rounded-xl bg-siqap-orange hover:bg-siqap-orange-hover text-siqap-navy font-black text-xs inline-flex items-center space-x-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Main Lagi</span>
          </button>
        </div>
      </div>
    );
  }

  const isUrgent = timeLeft <= 5;

  return (
    <div className="max-w-lg mx-auto bg-white border-2 border-siqap-orange-dark rounded-3xl p-5 sm:p-6 shadow-md space-y-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-black uppercase tracking-wider text-siqap-orange-dark">
          SD · COCOKKAN GAMBAR · {currentIdx + 1}/{questions.length}
        </span>
        <motion.span
          animate={isUrgent ? { scale: [1, 1.12, 1] } : { scale: 1 }}
          transition={isUrgent ? { duration: 0.5, repeat: Infinity } : undefined}
          className={`px-3 py-1 rounded-xl text-xs font-black inline-flex items-center space-x-1 ${
            isUrgent ? "bg-quiz-red text-white" : "bg-siqap-navy text-white"
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>{timeLeft} dtk</span>
        </motion.span>
      </div>

      <motion.div
        key={currentIdx}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="p-4 rounded-2xl bg-siqap-cream border border-siqap-border"
      >
        <h2 className="text-lg sm:text-xl font-black text-siqap-navy leading-snug">
          {currentQ.prompt}
        </h2>
      </motion.div>

      <div className="grid grid-cols-2 gap-3">
        {currentQ.options.map((opt, idx) => (
          <motion.button
            key={`${currentIdx}-${idx}`}
            type="button"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: idx * 0.05 }}
            whileHover={{ scale: 1.03, y: -3 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              sounds.tap();
              advance(idx);
            }}
            className={`p-5 rounded-2xl border-2 flex flex-col items-center justify-center space-y-2 shadow-sm cursor-pointer transition ${opt.bgClass}`}
          >
            <span className="text-5xl sm:text-6xl select-none">{opt.emoji}</span>
            <span className="text-sm font-black text-siqap-navy">{opt.label}</span>
          </motion.button>
        ))}
      </div>

      <button
        type="button"
        onClick={onBack}
        className="text-xs font-bold text-siqap-muted hover:text-siqap-navy cursor-pointer"
      >
        ← Kembali ke pilihan game
      </button>
    </div>
  );
}
