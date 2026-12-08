"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import confetti from "canvas-confetti";
import { CheckCircle2, RotateCcw, Send, Trophy, XCircle, Play, BookOpen, KeyRound, Loader2 } from "lucide-react";
import { sounds } from "@/lib/sound";
import { launchArenaAsHost } from "@/lib/host-arena";
import {
  SUBJECTS_BY_LEVEL,
  QUESTION_COUNT_OPTIONS,
  SubjectId,
  GeneratedEssayQuestion,
  generateEssayQuestions,
} from "./subject-question-bank";

export function EssayQuizGame({
  level,
  onBack,
}: {
  level: "SMP" | "SMA";
  onBack: () => void;
}) {
  const router = useRouter();
  const subjects = SUBJECTS_BY_LEVEL[level];
  const [selectedSubject, setSelectedSubject] = useState<SubjectId>(subjects[0].id);
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [questions, setQuestions] = useState<GeneratedEssayQuestion[]>([]);
  const [started, setStarted] = useState(false);
  const [isHosting, setIsHosting] = useState(false);
  const [hostError, setHostError] = useState<string | null>(null);

  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);

  const activeSubjectMeta = subjects.find((s) => s.id === selectedSubject) || subjects[0];

  const handleStart = () => {
    const generated = generateEssayQuestions(level, selectedSubject, questionCount);
    setQuestions(generated);
    setIndex(0);
    setAnswer("");
    setSubmitted(false);
    setIsCorrect(false);
    setCorrectCount(0);
    setFinished(false);
    setStarted(true);
  };

  const handleStartAsHost = async () => {
    setHostError(null);
    setIsHosting(true);
    try {
      const generated = generateEssayQuestions(level, selectedSubject, questionCount);
      const pin = await launchArenaAsHost({
        title: `Esai ${level} · ${activeSubjectMeta.label} (${questionCount} Soal)`,
        description: `Sesi Live Esai ${level} mata pelajaran ${activeSubjectMeta.label}.`,
        questions: generated.map((q) => ({
          type: "essay",
          text: q.question,
          options: q.acceptedKeywords.slice(0, 4).map((kw) => ({ text: kw })),
          correctIndexes: [0],
          timeLimitSec: 30,
          explanation: q.explanation,
        })),
      });
      router.push(`/host/${pin}`);
    } catch (err: unknown) {
      setHostError(err instanceof Error ? err.message : "Gagal membuat sesi Host.");
    } finally {
      setIsHosting(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (submitted || !answer.trim()) return;
    const current = questions[index];
    const cleaned = answer.trim().toLowerCase();
    const ok = current.acceptedKeywords.some((kw) =>
      cleaned.includes(kw.toLowerCase())
    );
    setIsCorrect(ok);
    setSubmitted(true);
    if (ok) {
      sounds.correct();
      setCorrectCount((c) => c + 1);
    } else {
      sounds.wrong();
    }
  };

  const handleNext = () => {
    if (index + 1 >= questions.length) {
      setFinished(true);
      sounds.podium();
      confetti({ particleCount: 95, spread: 70, origin: { y: 0.6 } });
      return;
    }
    setIndex((i) => i + 1);
    setAnswer("");
    setSubmitted(false);
    setIsCorrect(false);
  };

  if (!started) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-white border-2 border-siqap-orange-dark rounded-3xl p-6 shadow-md space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-siqap-orange-dark">
                GAMES {level} · ESAI SINGKAT
              </span>
              <h2 className="text-2xl font-black text-siqap-navy">
                Pilih Mata Pelajaran &amp; Jumlah Soal
              </h2>
            </div>
            <BookOpen className="w-8 h-8 text-siqap-orange shrink-0" />
          </div>

          <div className="space-y-2.5">
            <label className="block text-xs font-black uppercase tracking-wider text-siqap-navy">
              1. Kategori Mata Pelajaran ({subjects.length} Pilihan)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {subjects.map((sub) => {
                const active = selectedSubject === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setSelectedSubject(sub.id)}
                    className={`p-3 rounded-2xl border-2 text-left flex items-center space-x-2.5 transition cursor-pointer ${
                      active
                        ? "bg-siqap-navy text-white border-siqap-orange shadow-md"
                        : "bg-siqap-cream/60 text-siqap-navy border-siqap-border hover:border-siqap-orange"
                    }`}
                  >
                    <span className="text-2xl">{sub.emoji}</span>
                    <span className="text-xs sm:text-sm font-black leading-tight">
                      {sub.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="block text-xs font-black uppercase tracking-wider text-siqap-navy">
              2. Jumlah Soal (5 – 100 Soal)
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
                onClick={handleStart}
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
      </div>
    );
  }

  if (finished) {
    const answeredTotal = Math.max(index + (submitted ? 1 : 0), 1);
    const finalScore = Math.round((correctCount / questions.length) * 100);
    return (
      <div className="max-w-lg mx-auto bg-white border-2 border-siqap-orange-dark rounded-3xl p-6 text-center space-y-4 shadow-md">
        <Trophy className="w-14 h-14 text-siqap-orange-dark mx-auto" />
        <h2 className="text-2xl font-black text-siqap-navy">
          Esai {level} · {activeSubjectMeta.label} Selesai!
        </h2>
        <p className="text-sm font-bold text-siqap-muted">
          Benar {correctCount} dari {questions.length} soal (dikerjakan {answeredTotal}) · Nilai:{" "}
          <span className="text-siqap-orange-dark font-black">{finalScore}/100</span>
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => setStarted(false)}
            className="px-4 py-2.5 rounded-xl bg-siqap-cream border border-siqap-border text-siqap-navy font-bold text-xs cursor-pointer"
          >
            Ganti Kategori / Jumlah
          </button>
          <button
            type="button"
            onClick={handleStart}
            className="px-5 py-2.5 rounded-xl bg-siqap-orange hover:bg-siqap-orange-hover text-siqap-navy font-black text-xs inline-flex items-center space-x-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Main Lagi</span>
          </button>
        </div>
      </div>
    );
  }

  const current = questions[index];
  const progressPct = ((index + 1) / questions.length) * 100;

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div className="bg-white border-2 border-siqap-orange-dark rounded-3xl p-6 shadow-md space-y-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-black uppercase tracking-wider text-siqap-orange-dark">
            ESAI {level} · {activeSubjectMeta.emoji} {activeSubjectMeta.label} · {index + 1}/
            {questions.length}
          </span>
          <span className="px-3 py-1 rounded-full bg-siqap-navy text-white text-xs font-black">
            Benar: {correctCount}
          </span>
        </div>

        <div className="h-2 w-full rounded-full bg-siqap-cream overflow-hidden">
          <div
            className="h-full bg-siqap-orange transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <h2 className="text-lg sm:text-xl font-black text-siqap-navy leading-snug">
          {current.question}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-3">
          <textarea
            rows={3}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            disabled={submitted}
            placeholder="Ketik jawaban singkatmu di sini..."
            className="w-full p-4 rounded-2xl bg-siqap-cream/60 border-2 border-siqap-border focus:border-siqap-orange focus:outline-none text-sm font-bold text-siqap-navy disabled:opacity-70"
          />

          {!submitted && (
            <button
              type="submit"
              disabled={!answer.trim()}
              className="w-full py-3.5 rounded-2xl bg-siqap-orange hover:bg-siqap-orange-hover disabled:bg-siqap-border disabled:text-siqap-muted text-siqap-navy font-black text-sm inline-flex items-center justify-center space-x-2 shadow-md cursor-pointer disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
              <span>Periksa Jawaban Esai</span>
            </button>
          )}
        </form>

        {submitted && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className={`p-4 rounded-2xl border-2 space-y-2 ${
              isCorrect
                ? "bg-quiz-green/15 border-quiz-green"
                : "bg-quiz-red/10 border-quiz-red/40"
            }`}
          >
            <div className="flex items-center space-x-2 font-black text-sm text-siqap-navy">
              {isCorrect ? (
                <CheckCircle2 className="w-5 h-5 text-quiz-green" />
              ) : (
                <XCircle className="w-5 h-5 text-quiz-red" />
              )}
              <span>{isCorrect ? "Jawaban Tepat!" : "Belum Tepat"}</span>
            </div>
            <p className="text-xs font-bold text-siqap-navy">
              Kunci Jawaban: <span className="text-siqap-orange-dark">{current.sampleAnswer}</span>
            </p>
            <p className="text-xs font-medium text-siqap-muted">{current.explanation}</p>
            <button
              type="button"
              onClick={handleNext}
              className="mt-1 px-5 py-2.5 rounded-xl bg-siqap-navy hover:bg-siqap-navy-dark text-white font-black text-xs cursor-pointer"
            >
              {index + 1 >= questions.length ? "Lihat Nilai Akhir →" : "Soal Berikutnya →"}
            </button>
          </motion.div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-siqap-border">
          <button
            type="button"
            onClick={() => setStarted(false)}
            className="px-4 py-2 rounded-xl bg-siqap-cream border border-siqap-border text-siqap-navy font-bold text-xs cursor-pointer"
          >
            ← Ganti Kategori
          </button>
          <button
            type="button"
            onClick={() => setFinished(true)}
            className="px-3.5 py-2 rounded-xl bg-white border border-siqap-border text-siqap-muted hover:text-siqap-navy font-bold text-xs cursor-pointer"
          >
            Selesai &amp; Lihat Skor
          </button>
        </div>
      </div>
    </div>
  );
}
