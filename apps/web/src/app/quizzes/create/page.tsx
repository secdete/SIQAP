"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import NextLink from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { GenerateQuizOutput } from "@siqap/shared";
import { getSocket } from "@/lib/socket";
import { useHostStore } from "@/lib/store";
import {
  Sparkles,
  Plus,
  Trash2,
  Save,
  Clock,
  AlertCircle,
  Loader2,
  ArrowLeft,
  X,
  KeyRound,
  Copy,
  Check,
  Play,
  FileUp,
  FileText,
  Upload,
  Image as ImageIcon,
  ChevronDown,
} from "lucide-react";

interface OptionItem {
  text: string;
  matchText?: string;
  icon?: string;
}

type BuilderQuestionType =
  | "multiple_choice"
  | "true_false"
  | "matching"
  | "essay"
  | "image_match"
  | "puzzle"
  | "memory";

interface QuestionFormItem {
  type: BuilderQuestionType;
  text: string;
  imageUrl?: string;
  options: OptionItem[];
  correctIndexes: number[];
  timeLimitSec: number;
  pointsMode: "standard" | "double" | "none";
  explanation?: string;
  isAiGenerated?: boolean;
}

/**
 * Center-crops and compresses an uploaded image file to a 540x540 square JPEG data URL
 * so custom puzzle images stay lightweight (~40 KB) for Socket.IO and DB storage.
 */
/**
 * Resizes an uploaded question image while preserving its original aspect ratio
 * (max 720px on the longest side) so diagrams, formulas, and photos stay sharp
 * without being cropped.
 */
function resizeThumbImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("File bukan gambar yang valid."));
      img.onload = () => {
        const maxSide = 220;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Browser tidak mendukung pemrosesan gambar."));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function resizeQuestionImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("File bukan gambar yang valid."));
      img.onload = () => {
        const maxSide = 720;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Browser tidak mendukung pemrosesan gambar."));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function resizeImageToSquareDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("File bukan gambar yang valid."));
      img.onload = () => {
        const size = 540;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Browser tidak mendukung pemrosesan gambar."));
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const QUESTION_THEMES: { id: BuilderQuestionType; label: string; short: string }[] = [
  { id: "multiple_choice", label: "ABCD (Pilihan Ganda)", short: "ABCD" },
  { id: "matching", label: "Tarik Garis", short: "Tarik Garis" },
  { id: "essay", label: "Esai", short: "Esai" },
  { id: "image_match", label: "Cocokkan Gambar", short: "Gambar" },
  { id: "puzzle", label: "Puzzle (3×3 / 4×4)", short: "Puzzle" },
  { id: "memory", label: "Menghafal Gambar", short: "Memory" },
];

const QUICK_EMOJIS = ["☀️", "🌍", "🦁", "🦒", "🚆", "🍊", "⚛️", "🔬", "🧬", "🪐", "🌋", "🏆"];

const OPTION_BADGES = [
  { label: "A", color: "bg-quiz-red text-white border-quiz-red" },
  { label: "B", color: "bg-quiz-yellow text-siqap-navy-dark border-quiz-yellow" },
  { label: "C", color: "bg-quiz-green text-siqap-navy-dark border-quiz-green" },
  { label: "D", color: "bg-quiz-purple text-white border-quiz-purple" },
];

export default function CreateQuizPage() {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [questions, setQuestions] = useState<QuestionFormItem[]>([
    {
      type: "multiple_choice",
      text: "",
      options: [{ text: "" }, { text: "" }, { text: "" }, { text: "" }],
      correctIndexes: [0],
      timeLimitSec: 15,
      pointsMode: "standard",
      explanation: "",
    },
  ]);
  // Accordion: index soal yang editor lengkapnya terbuka; -1 = semua tertutup.
  const [openQuestionIdx, setOpenQuestionIdx] = useState(0);

  // AI Modal State
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [aiTopic, setAiTopic] = useState("");
  const [aiText, setAiText] = useState("");
  const [aiCount, setAiCount] = useState(5);
  const [aiDifficulty, setAiDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [aiTimeLimit, setAiTimeLimit] = useState(15);
  const [globalTimeLimit, setGlobalTimeLimit] = useState(15);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isParsingPdf, setIsParsingPdf] = useState(false);
  const [pdfInfo, setPdfInfo] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [isCreatingPin, setIsCreatingPin] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [createdPin, setCreatedPin] = useState<string | null>(null);
  const [copiedPin, setCopiedPin] = useState(false);
  const { setHostInfo } = useHostStore();

  // Close the AI modal on Escape while it is open (R-26: dialogs must be closable).
  useEffect(() => {
    if (!isAiModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsAiModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isAiModalOpen]);

  // Add Question
  const handleAddQuestion = () => {
    setQuestions([
      ...questions,
      {
        type: "multiple_choice",
        text: "",
        options: [{ text: "" }, { text: "" }, { text: "" }, { text: "" }],
        correctIndexes: [0],
        timeLimitSec: globalTimeLimit,
        pointsMode: "standard",
        explanation: "",
      },
    ]);
    setOpenQuestionIdx(questions.length);
  };

  const handleRemoveQuestion = (qIdx: number) => {
    if (questions.length <= 1) return;
    setQuestions(questions.filter((_, idx) => idx !== qIdx));
    setOpenQuestionIdx((prev) => {
      if (prev > qIdx) return prev - 1;
      if (prev === qIdx) return Math.max(0, qIdx - 1);
      return prev;
    });
  };

  const handleQuestionTextChange = (qIdx: number, val: string) => {
    const updated = [...questions];
    updated[qIdx].text = val;
    setQuestions(updated);
  };

  const handleOptionTextChange = (qIdx: number, oIdx: number, val: string) => {
    const updated = [...questions];
    updated[qIdx].options[oIdx].text = val;
    setQuestions(updated);
  };

  const handleMatchTextChange = (qIdx: number, oIdx: number, val: string) => {
    const updated = [...questions];
    updated[qIdx].options[oIdx].matchText = val;
    setQuestions(updated);
  };

  const handleOptionIconChange = (qIdx: number, oIdx: number, val: string) => {
    const updated = [...questions];
    updated[qIdx].options[oIdx].icon = val;
    setQuestions(updated);
  };

  const handleQuestionTypeChange = (
    qIdx: number,
    newType: BuilderQuestionType
  ) => {
    const updated = [...questions];
    const current = updated[qIdx];
    if (current.type === newType) return;

    const defaultPrompts = new Set([
      "Jodohkan pasangan yang tepat berikut ini!",
      "Pilih gambar yang paling sesuai dengan soal berikut!",
      "Susun potongan gambar ini menjadi utuh secepat mungkin!",
      "Hafalkan dan cocokkan semua pasangan gambar berikut!",
    ]);
    const customText = defaultPrompts.has(current.text.trim()) ? "" : current.text;

    if (newType === "matching") {
      updated[qIdx] = {
        ...current,
        type: "matching",
        imageUrl: undefined,
        text: customText || "Jodohkan pasangan yang tepat berikut ini!",
        options: [
          { text: current.options[0]?.text || "", matchText: "" },
          { text: current.options[1]?.text || "", matchText: "" },
          { text: current.options[2]?.text || "", matchText: "" },
        ],
        correctIndexes: [0, 1, 2],
      };
    } else if (newType === "essay") {
      updated[qIdx] = {
        ...current,
        type: "essay",
        imageUrl: undefined,
        text: customText,
        options: [{ text: "" }],
        correctIndexes: [0],
        timeLimitSec: Math.max(current.timeLimitSec, 25),
      };
    } else if (newType === "image_match") {
      updated[qIdx] = {
        ...current,
        type: "image_match",
        imageUrl: undefined,
        text: customText || "Pilih gambar yang paling sesuai dengan soal berikut!",
        options: [
          { text: "", icon: "☀️" },
          { text: "", icon: "🌍" },
          { text: "", icon: "🦁" },
          { text: "", icon: "🚆" },
        ],
        correctIndexes: [0],
      };
    } else if (newType === "puzzle") {
      updated[qIdx] = {
        ...current,
        type: "puzzle",
        text: customText || "Susun potongan gambar ini menjadi utuh secepat mungkin!",
        options: [{ text: "3", icon: "sd-park" }],
        correctIndexes: [1],
        timeLimitSec: Math.max(current.timeLimitSec, 45),
      };
    } else if (newType === "memory") {
      updated[qIdx] = {
        ...current,
        type: "memory",
        text: customText,
        options: [
          { text: "", icon: "8" },
          { text: "" },
          { text: "" },
          { text: "" },
        ],
        correctIndexes: [0],
        timeLimitSec: Math.max(current.timeLimitSec, 30),
      };
    } else {
      updated[qIdx] = {
        ...current,
        type: "multiple_choice",
        imageUrl: undefined,
        text: customText,
        options: [
          { text: current.options[0]?.text || "" },
          { text: current.options[1]?.text || "" },
          { text: current.options[2]?.text || "" },
          { text: current.options[3]?.text || "" },
        ],
        correctIndexes: [0],
      };
    }
    setQuestions(updated);
  };

  const handleAddOptionItem = (qIdx: number, maxCount: number, item: OptionItem) => {
    const updated = [...questions];
    if (updated[qIdx].options.length >= maxCount) return;
    updated[qIdx].options.push(item);
    if (updated[qIdx].type === "matching") {
      updated[qIdx].correctIndexes = updated[qIdx].options.map((_, i) => i);
    }
    setQuestions(updated);
  };

  const handleRemoveOptionItem = (qIdx: number, oIdx: number, minCount: number) => {
    const updated = [...questions];
    if (updated[qIdx].options.length <= minCount) return;
    updated[qIdx].options.splice(oIdx, 1);
    if (updated[qIdx].type === "matching") {
      updated[qIdx].correctIndexes = updated[qIdx].options.map((_, i) => i);
    }
    setQuestions(updated);
  };

  const handleCorrectIndexToggle = (qIdx: number, oIdx: number) => {
    const updated = [...questions];
    updated[qIdx].correctIndexes = [oIdx];
    setQuestions(updated);
  };

  const handleImageUrlChange = (qIdx: number, imageUrl: string | undefined) => {
    const updated = [...questions];
    updated[qIdx].imageUrl = imageUrl;
    setQuestions(updated);
  };

  const handlePuzzleFileUpload = async (qIdx: number, file: File | null) => {
    if (!file) return;
    setSaveError(null);
    if (!file.type.startsWith("image/")) {
      setSaveError("Pilih file gambar (JPG, PNG, atau WebP).");
      return;
    }
    try {
      const dataUrl = await resizeImageToSquareDataUrl(file);
      const updated = [...questions];
      updated[qIdx].imageUrl = dataUrl;
      updated[qIdx].options[0].icon = "custom";
      setQuestions(updated);
    } catch (err: unknown) {
      setSaveError(err instanceof Error ? err.message : "Gagal memproses gambar puzzle.");
    }
  };

  const handleQuestionImageUpload = async (qIdx: number, file: File | null) => {
    if (!file) return;
    setSaveError(null);
    if (!file.type.startsWith("image/")) {
      setSaveError("Pilih file gambar (JPG, PNG, atau WebP).");
      return;
    }
    try {
      const dataUrl = await resizeQuestionImageToDataUrl(file);
      handleImageUrlChange(qIdx, dataUrl);
    } catch (err: unknown) {
      setSaveError(err instanceof Error ? err.message : "Gagal memproses gambar soal.");
    }
  };

  const handleMatchingOptionImageUpload = async (
    qIdx: number,
    oIdx: number,
    file: File | null
  ) => {
    if (!file) return;
    setSaveError(null);
    if (!file.type.startsWith("image/")) {
      setSaveError("Pilih file gambar (JPG, PNG, atau WebP).");
      return;
    }
    try {
      const dataUrl = await resizeThumbImageToDataUrl(file);
      const updated = [...questions];
      updated[qIdx].options[oIdx].icon = dataUrl;
      setQuestions(updated);
    } catch (err: unknown) {
      setSaveError(err instanceof Error ? err.message : "Gagal memproses gambar pasangan.");
    }
  };

  const handleExplanationChange = (qIdx: number, val: string) => {
    const updated = [...questions];
    updated[qIdx].explanation = val;
    setQuestions(updated);
  };

  const handleTimeLimitChange = (qIdx: number, val: number) => {
    const updated = [...questions];
    updated[qIdx].timeLimitSec = val;
    setQuestions(updated);
  };

  const handleApplyGlobalTimeLimit = (val: number) => {
    setGlobalTimeLimit(val);
    setQuestions((prev) => prev.map((q) => ({ ...q, timeLimitSec: val })));
  };

  // AI Generation Handler
  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAiError(null);
    setPdfInfo(null);
    setIsParsingPdf(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/ai/parse-pdf", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || "Gagal membaca file PDF.");
      }

      setAiText(data.text);
      if (!aiTopic.trim()) {
        setAiTopic(file.name.replace(/\.pdf$/i, ""));
      }
      setPdfInfo(
        `Berhasil membaca "${data.fileName}" (${data.totalPages} halaman${data.wasTruncated ? ", dipotong ke 14.500 karakter" : ""}).`
      );
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : "Gagal mengimpor file PDF.");
    } finally {
      setIsParsingPdf(false);
      e.target.value = "";
    }
  };

  const handleGenerateAi = async () => {
    if (!aiTopic.trim() && !aiText.trim()) {
      setAiError("Mohon masukkan topik atau materi teks referensi.");
      return;
    }

    setAiError(null);
    setIsGenerating(true);

    try {
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: aiTopic.trim() || undefined,
          text: aiText.trim() || undefined,
          count: aiCount,
          difficulty: aiDifficulty,
          language: "id",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || "Gagal membuat kuis dengan AI.");
      }

      if (data.questions && Array.isArray(data.questions)) {
        if (!title && aiTopic) {
          setTitle(`Kuis ${aiTopic}`);
        }

        // GenerateQuizOutput already matches the QuestionInput shape minus `id`,
        // so pass the validated payload through instead of re-wrapping it.
        const generated: QuestionFormItem[] = data.questions.map(
          (q: GenerateQuizOutput["questions"][number]) => ({
            type: q.type,
            text: q.text,
            options: q.options,
            correctIndexes: q.correctIndexes,
            timeLimitSec: aiTimeLimit || q.timeLimitSec || 15,
            pointsMode: q.pointsMode,
            explanation: q.explanation ?? "",
            isAiGenerated: true,
          })
        );

        setQuestions(generated);
        setOpenQuestionIdx(0);
        setIsAiModalOpen(false);
      }
    } catch (err: unknown) {
      setAiError(
        err instanceof Error && err.message
          ? err.message
          : "Terjadi kesalahan saat memanggil AI generator."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  // Save Quiz (optionally open live room immediately to get 6-digit PIN)
  const handleSaveQuiz = async (openRoomImmediately = false) => {
    setSaveError(null);

    if (!title.trim()) {
      setSaveError("Judul kuis tidak boleh kosong.");
      return;
    }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.text.trim()) {
        setSaveError(`Teks pertanyaan nomor ${i + 1} tidak boleh kosong.`);
        return;
      }
      for (let j = 0; j < q.options.length; j++) {
        if (q.type === "puzzle") continue;
        if (q.type === "matching" && q.options[j].icon) {
          // Left item has an uploaded image; text label is optional.
        } else if (!q.options[j].text.trim()) {
          setSaveError(
            q.type === "matching"
              ? `Item kiri pasangan ${j + 1} pada nomor ${i + 1} wajib diisi teks atau gambar.`
              : q.type === "essay"
                ? `Kunci jawaban esai nomor ${i + 1} tidak boleh kosong.`
                : `Pilihan opsi ${j + 1} pada nomor ${i + 1} tidak boleh kosong.`
          );
          return;
        }
        if (q.type === "matching" && !q.options[j].matchText?.trim()) {
          setSaveError(`Pasangan kanan baris ${j + 1} pada nomor ${i + 1} tidak boleh kosong.`);
          return;
        }
      }
    }

    if (openRoomImmediately) {
      setIsCreatingPin(true);
    } else {
      setIsSaving(true);
    }

    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        questions: questions.map((q) => ({
          type: q.type,
          text: q.text.trim(),
          ...(q.imageUrl?.trim() ? { imageUrl: q.imageUrl.trim() } : {}),
          options: q.options.map((o, oIdx) => ({
            text:
              o.text.trim() ||
              (q.type === "matching" && o.icon
                ? `Gambar #${oIdx + 1}`
                : q.type === "memory" && o.icon
                  ? `Kartu #${oIdx + 1}`
                  : "3"),
            ...(q.type === "matching" ? { matchText: o.matchText?.trim() || "" } : {}),
            ...(o.icon ? { icon: o.icon } : {}),
          })),
          correctIndexes:
            q.type === "matching"
              ? q.options.map((_, idx) => idx)
              : q.type === "puzzle"
                ? [1]
                : q.type === "essay"
                  ? [0]
                  : q.correctIndexes,
          timeLimitSec: q.timeLimitSec,
          pointsMode: q.pointsMode,
          explanation: q.explanation?.trim(),
        })),
      };

      const res = await fetch("/api/quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Gagal menyimpan kuis.");
      }

      if (!openRoomImmediately) {
        router.push("/quizzes");
        return;
      }

      const socket = getSocket();
      if (!socket.connected) {
        socket.connect();
      }

      await new Promise<void>((resolve, reject) => {
        socket.emit("host:create", { quizId: data.id }, (ack) => {
          if (ack.ok) {
            setHostInfo(ack.pin, ack.hostToken);
            setCreatedPin(ack.pin);
            window.scrollTo({ top: 0, behavior: "smooth" });
            resolve();
          } else {
            reject(new Error(ack.message || ack.error || "Kuis tersimpan, namun gagal membuat PIN sesi."));
          }
        });
      });
    } catch (err: unknown) {
      setSaveError(err instanceof Error ? err.message : "Gagal menyimpan kuis.");
    } finally {
      setIsSaving(false);
      setIsCreatingPin(false);
    }
  };

  const handleCopyPin = () => {
    if (!createdPin) return;
    navigator.clipboard?.writeText(createdPin).catch(() => {});
    setCopiedPin(true);
    setTimeout(() => setCopiedPin(false), 2000);
  };

  return (
    <div className="min-h-screen bg-siqap-sand text-siqap-navy-dark flex flex-col">
      {/* Header */}
      <header className="border-b-2 border-siqap-orange bg-siqap-navy text-white sticky top-0 z-50 shadow-md">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <NextLink
              href="/quizzes"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
            >
              <ArrowLeft className="w-5 h-5" />
            </NextLink>
            <h1 className="text-lg font-black tracking-tight text-white">Quiz Builder SIQAP</h1>
          </div>

          <div className="flex items-center space-x-3">
            <label className="px-4 py-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs rounded-xl flex items-center space-x-1.5 transition cursor-pointer">
              {isParsingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin text-siqap-orange" />
              ) : (
                <FileUp className="w-4 h-4 text-siqap-orange" />
              )}
              <span>{isParsingPdf ? "Membaca PDF..." : "Import PDF"}</span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => {
                  setIsAiModalOpen(true);
                  handlePdfUpload(e);
                }}
                disabled={isParsingPdf}
                className="hidden"
              />
            </label>

            <button
              onClick={() => setIsAiModalOpen(true)}
              className="px-4 py-2 bg-siqap-orange/20 border border-siqap-orange text-siqap-peach hover:text-siqap-navy hover:bg-siqap-orange font-bold text-xs rounded-xl flex items-center space-x-1.5 transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-siqap-orange" />
              <span>AI Quiz Generator</span>
            </button>

            <button
              onClick={() => handleSaveQuiz(false)}
              disabled={isSaving || isCreatingPin}
              className="px-4 py-2 bg-white/10 hover:bg-white/20 disabled:opacity-50 text-white font-bold text-xs rounded-xl flex items-center space-x-1.5 transition cursor-pointer"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Simpan Draf</span>
            </button>

            <button
              onClick={() => handleSaveQuiz(true)}
              disabled={isSaving || isCreatingPin}
              className="px-5 py-2 bg-siqap-orange hover:bg-siqap-orange-hover disabled:opacity-50 text-siqap-navy font-black text-xs rounded-xl flex items-center space-x-1.5 shadow-md shadow-siqap-orange/30 transition cursor-pointer"
            >
              {isCreatingPin ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <KeyRound className="w-4 h-4" />
              )}
              <span>Simpan &amp; Buat PIN</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 py-8 flex-1 w-full space-y-6">
        {/* PIN Akses Siswa Banner */}
        {createdPin ? (
          <div className="bg-siqap-navy text-white border-4 border-siqap-orange rounded-3xl p-6 sm:p-8 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-3 text-center md:text-left">
              <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-siqap-orange text-siqap-navy text-xs font-black uppercase tracking-wider">
                <KeyRound className="w-3.5 h-3.5" />
                <span>PIN Ruang Kuis Siap Dibagikan</span>
              </span>
              <div className="text-5xl sm:text-6xl font-black tracking-widest text-siqap-orange">
                {createdPin}
              </div>
              <p className="text-xs sm:text-sm text-siqap-peach max-w-md">
                Siswa dapat masuk ke <strong>/join</strong> dengan PIN di atas atau scan QR Code di samping.
              </p>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleCopyPin}
                  className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white font-bold text-xs rounded-xl inline-flex items-center space-x-1.5 transition cursor-pointer"
                >
                  {copiedPin ? <Check className="w-4 h-4 text-quiz-green" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedPin ? "PIN Disalin" : "Salin PIN"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => router.push(`/host/${createdPin}`)}
                  className="px-5 py-2.5 bg-siqap-orange hover:bg-siqap-orange-hover text-siqap-navy font-black text-xs rounded-xl inline-flex items-center space-x-1.5 shadow-lg shadow-siqap-orange/30 transition cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Buka Dashboard Monitoring Host</span>
                </button>
              </div>
            </div>
            <div className="p-3.5 bg-white rounded-2xl shadow-lg shrink-0 flex flex-col items-center">
              <QRCodeSVG
                value={
                  typeof window !== "undefined"
                    ? `${window.location.origin}/join?pin=${createdPin}`
                    : `/join?pin=${createdPin}`
                }
                size={140}
              />
              <span className="mt-2 text-[10px] font-black text-siqap-navy uppercase tracking-wider">
                Scan untuk Gabung
              </span>
            </div>
          </div>
        ) : (
          <div className="bg-siqap-navy text-white border-2 border-siqap-orange/60 rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3 shadow-md">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-siqap-orange/20 border border-siqap-orange text-siqap-orange flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-black">PIN Akses Siswa Otomatis</p>
                <p className="text-xs text-siqap-peach">
                  Klik <strong>Simpan &amp; Buat PIN</strong> setelah soal siap untuk langsung mendapatkan PIN 6 digit &amp; QR Code bagi siswa.
                </p>
              </div>
            </div>
          </div>
        )}

        {saveError && (
          <div
            role="alert"
            className="p-4 bg-quiz-red/10 border-2 border-quiz-red/40 rounded-2xl flex items-start space-x-3"
          >
            <AlertCircle className="w-5 h-5 text-quiz-red shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-black text-quiz-red-dark">Kuis belum bisa disimpan</p>
              <p className="text-xs text-quiz-red-dark mt-1 leading-relaxed">{saveError}</p>
            </div>
          </div>
        )}

        {/* Title & Description Box */}
        <div className="bg-siqap-cream border-2 border-siqap-border rounded-3xl p-6 shadow-md">
          <label className="block text-xs font-black text-siqap-navy uppercase tracking-wider mb-2">
            Judul Kuis
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Kuis Teknologi & Transformasi Digital"
            className="w-full text-xl font-black px-4 py-3 rounded-2xl bg-white border-2 border-siqap-border text-siqap-navy placeholder:text-siqap-muted focus:outline-none focus:border-siqap-orange transition mb-4"
          />

          <label className="block text-xs font-bold text-siqap-muted uppercase tracking-wider mb-2">
            Deskripsi (Opsional)
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Deskripsi singkat materi kuis..."
            className="w-full text-xs font-semibold px-4 py-2.5 rounded-xl bg-white border border-siqap-border text-siqap-navy-dark placeholder:text-siqap-muted focus:outline-none focus:border-siqap-orange transition"
          />
        </div>

        {/* Questions List */}
        <div className="space-y-6">
          {/* Global Batch Time Setting Toolbar */}
          <div className="flex flex-wrap items-center justify-between bg-white border-2 border-siqap-border rounded-2xl p-4 gap-3 shadow-sm">
            <div className="flex items-center space-x-2 text-xs font-black text-siqap-navy">
              <Clock className="w-4 h-4 text-siqap-orange" />
              <span>Durasi Waktu Default per Soal:</span>
            </div>
            <div className="flex items-center space-x-2">
              <select
                value={globalTimeLimit}
                onChange={(e) => handleApplyGlobalTimeLimit(Number(e.target.value))}
                className="bg-siqap-cream border border-siqap-border text-siqap-navy rounded-xl px-3 py-1.5 text-xs font-bold focus:outline-none focus:border-siqap-orange"
              >
                <option value={5}>5 Detik (Cepat / Blitz)</option>
                <option value={10}>10 Detik</option>
                <option value={15}>15 Detik (Standar)</option>
                <option value={20}>20 Detik</option>
                <option value={30}>30 Detik</option>
                <option value={45}>45 Detik</option>
                <option value={60}>60 Detik (1 Menit)</option>
                <option value={90}>90 Detik</option>
                <option value={120}>120 Detik (2 Menit)</option>
              </select>
              <button
                type="button"
                onClick={() => handleApplyGlobalTimeLimit(globalTimeLimit)}
                className="px-3.5 py-1.5 bg-siqap-navy hover:bg-siqap-navy-dark text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
              >
                Terapkan ke Semua ({questions.length})
              </button>
            </div>
          </div>

          {questions.map((q, qIdx) => {
            const typeShort = (
              QUESTION_THEMES.find(
                (t) =>
                  t.id === q.type ||
                  (t.id === "multiple_choice" && q.type === "true_false")
              ) ?? QUESTION_THEMES[0]
            ).short;
            return (
            <div
              key={qIdx}
              className={`bg-siqap-cream border-2 border-siqap-border rounded-3xl shadow-md relative ${
                qIdx === openQuestionIdx ? "p-6" : "py-3 px-4"
              }`}
            >
              {/* Baris ringkas: selalu tampil, berfungsi sebagai toggle accordion */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setOpenQuestionIdx(qIdx === openQuestionIdx ? -1 : qIdx)
                  }
                  aria-expanded={qIdx === openQuestionIdx}
                  className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
                >
                  <span className="text-xs font-black uppercase tracking-wider bg-siqap-navy text-white px-3 py-1 rounded-xl shrink-0">
                    #{qIdx + 1}
                  </span>
                  <span className="text-[11px] font-black bg-siqap-orange text-siqap-navy px-2.5 py-1 rounded-lg shrink-0">
                    {typeShort}
                  </span>
                  <span
                    className={`text-xs font-bold truncate ${
                      (q.text || "").trim()
                        ? "text-siqap-navy"
                        : "text-siqap-muted italic"
                    }`}
                  >
                    {(q.text || "").trim() || "Belum ada teks"}
                  </span>
                  <span className="ml-auto text-[11px] font-bold text-siqap-muted shrink-0">
                    {q.timeLimitSec} dtk
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-siqap-orange shrink-0 transition-transform ${
                      qIdx === openQuestionIdx ? "rotate-180" : ""
                    }`}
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
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-siqap-border mb-4 mt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex flex-wrap rounded-xl bg-white border border-siqap-border p-0.5 text-[11px] font-bold gap-0.5">
                    {QUESTION_THEMES.map((theme) => {
                      const active =
                        theme.id === "multiple_choice"
                          ? q.type === "multiple_choice" || q.type === "true_false"
                          : q.type === theme.id;
                      return (
                        <button
                          key={theme.id}
                          type="button"
                          onClick={() => handleQuestionTypeChange(qIdx, theme.id)}
                          className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                            active
                              ? "bg-siqap-orange text-siqap-navy font-black"
                              : "text-siqap-muted hover:text-siqap-navy"
                          }`}
                        >
                          {theme.short}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  <div className="flex items-center space-x-1.5 text-xs font-bold text-siqap-muted">
                    <Clock className="w-3.5 h-3.5" />
                    <select
                      value={q.timeLimitSec}
                      onChange={(e) => handleTimeLimitChange(qIdx, Number(e.target.value))}
                      className="bg-white border border-siqap-border text-siqap-navy rounded-lg px-2 py-1 text-xs font-bold focus:outline-none"
                    >
                      <option value={5}>5 Detik</option>
                      <option value={10}>10 Detik</option>
                      <option value={15}>15 Detik</option>
                      <option value={20}>20 Detik</option>
                      <option value={30}>30 Detik</option>
                      <option value={45}>45 Detik</option>
                      <option value={60}>60 Detik</option>
                      <option value={90}>90 Detik</option>
                      <option value={120}>120 Detik</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Question Text */}
              <div className="mb-4">
                <label className="block text-xs font-bold text-siqap-navy uppercase tracking-wider mb-1.5">
                  Pertanyaan
                </label>
                <textarea
                  rows={2}
                  value={q.text}
                  onChange={(e) => handleQuestionTextChange(qIdx, e.target.value)}
                  placeholder="Ketik teks pertanyaan di sini..."
                  className="w-full text-sm font-bold p-3.5 rounded-2xl bg-white border-2 border-siqap-border text-siqap-navy placeholder:text-siqap-muted focus:outline-none focus:border-siqap-orange transition"
                />

                {/* Optional Question Image for ABCD, Esai, Tarik Garis, Gambar */}
                {q.type !== "puzzle" && q.type !== "memory" && (
                  <div className="mt-2.5 rounded-2xl border border-dashed border-siqap-border bg-white/80 p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-siqap-muted inline-flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-siqap-orange" />
                        <span>Gambar Soal (Opsional — cocok untuk grafik, peta, rumus, atau foto)</span>
                      </span>
                      <div className="flex items-center gap-2">
                        <label className="px-3 py-1.5 rounded-lg bg-siqap-cream hover:bg-siqap-orange hover:text-siqap-navy border border-siqap-border text-siqap-navy font-black text-xs inline-flex items-center gap-1.5 cursor-pointer transition">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{q.imageUrl ? "Ganti Gambar" : "Upload Gambar"}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0] ?? null;
                              void handleQuestionImageUpload(qIdx, file);
                              e.target.value = "";
                            }}
                          />
                        </label>
                        {q.imageUrl && (
                          <button
                            type="button"
                            onClick={() => handleImageUrlChange(qIdx, undefined)}
                            className="px-2.5 py-1.5 rounded-lg bg-white border border-siqap-border text-quiz-red hover:bg-quiz-red/10 font-bold text-xs cursor-pointer transition"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                    </div>

                    <input
                      type="url"
                      value={q.imageUrl?.startsWith("data:") ? "" : q.imageUrl || ""}
                      onChange={(e) =>
                        handleImageUrlChange(qIdx, e.target.value.trim() || undefined)
                      }
                      placeholder="Atau tempel link gambar (https://...) untuk soal ini"
                      className="w-full text-xs font-semibold px-3 py-2 rounded-lg bg-siqap-cream/60 border border-siqap-border text-siqap-navy placeholder:text-siqap-muted focus:outline-none focus:border-siqap-orange"
                    />

                    {q.imageUrl && (
                      <div className="pt-1">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={q.imageUrl}
                          alt={`Preview gambar soal nomor ${qIdx + 1}`}
                          className="max-h-48 w-auto rounded-xl border-2 border-siqap-border object-contain bg-siqap-cream"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Options per selected theme */}
              {q.type === "matching" ? (
                <div className="space-y-3 mb-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-siqap-orange-dark">
                      Pasangan Tarik Garis (bisa pakai gambar di kolom kiri, maks 6 pasangan)
                    </span>
                    {q.options.length < 6 && (
                      <button
                        type="button"
                        onClick={() => handleAddOptionItem(qIdx, 6, { text: "", matchText: "" })}
                        className="text-xs font-black text-siqap-navy hover:text-siqap-orange-dark inline-flex items-center space-x-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Tambah Pasangan</span>
                      </button>
                    )}
                  </div>

                  {q.options.map((opt, oIdx) => {
                    const badge = OPTION_BADGES[oIdx % OPTION_BADGES.length];
                    return (
                      <div
                        key={oIdx}
                        className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr_auto] items-center gap-2 p-3 rounded-2xl bg-white border-2 border-siqap-border"
                      >
                        <div className="flex items-center space-x-2">
                          <span
                            className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs shrink-0 border ${badge.color}`}
                          >
                            {oIdx + 1}
                          </span>
                          {opt.icon ? (
                            <div className="relative w-12 h-12 rounded-xl overflow-hidden border border-siqap-border bg-siqap-cream shrink-0">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={opt.icon}
                                alt={`Gambar item ${oIdx + 1}`}
                                className="w-full h-full object-contain"
                              />
                              <button
                                type="button"
                                onClick={() => handleOptionIconChange(qIdx, oIdx, "")}
                                title="Hapus gambar"
                                className="absolute top-0 right-0 w-4 h-4 bg-quiz-red text-white flex items-center justify-center text-[10px] font-black cursor-pointer"
                              >
                                ×
                              </button>
                            </div>
                          ) : (
                            <label
                              title="Upload gambar untuk item kiri ini"
                              className="w-10 h-10 rounded-xl border border-dashed border-siqap-border bg-siqap-cream/70 hover:border-siqap-orange flex items-center justify-center text-siqap-muted hover:text-siqap-orange cursor-pointer shrink-0 transition"
                            >
                              <ImageIcon className="w-4 h-4" />
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0] ?? null;
                                  void handleMatchingOptionImageUpload(qIdx, oIdx, file);
                                  e.target.value = "";
                                }}
                              />
                            </label>
                          )}
                          <input
                            type="text"
                            value={opt.text}
                            onChange={(e) => handleOptionTextChange(qIdx, oIdx, e.target.value)}
                            placeholder={
                              opt.icon
                                ? "Label opsional (boleh kosong)"
                                : `Item kiri #${oIdx + 1} (atau upload gambar)`
                            }
                            className="flex-1 text-xs font-bold text-siqap-navy-dark bg-transparent focus:outline-none"
                          />
                        </div>

                        <span className="hidden sm:inline text-xs font-black text-siqap-orange-dark px-1">
                          ↔
                        </span>

                        <input
                          type="text"
                          value={opt.matchText || ""}
                          onChange={(e) => handleMatchTextChange(qIdx, oIdx, e.target.value)}
                          placeholder={`Pasangan benar #${oIdx + 1}`}
                          className="w-full text-xs font-bold text-siqap-navy bg-siqap-cream/60 px-3 py-2 rounded-xl border border-siqap-border focus:outline-none focus:border-siqap-orange"
                        />

                        {q.options.length > 2 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveOptionItem(qIdx, oIdx, 2)}
                            className="p-1.5 text-quiz-red hover:text-quiz-red-dark cursor-pointer justify-self-end"
                            title="Hapus pasangan"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : q.type === "essay" ? (
                <div className="space-y-3 mb-4 bg-white border-2 border-siqap-border rounded-2xl p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-siqap-orange-dark">
                      Kunci Jawaban Esai (tidak peka huruf besar/kecil)
                    </span>
                    {q.options.length < 4 && (
                      <button
                        type="button"
                        onClick={() => handleAddOptionItem(qIdx, 4, { text: "" })}
                        className="text-xs font-black text-siqap-navy hover:text-siqap-orange-dark inline-flex items-center space-x-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Alternatif Jawaban</span>
                      </button>
                    )}
                  </div>
                  {q.options.map((opt, oIdx) => (
                    <div key={oIdx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={opt.text}
                        onChange={(e) => handleOptionTextChange(qIdx, oIdx, e.target.value)}
                        placeholder={
                          oIdx === 0
                            ? "Contoh: Fotosintesis"
                            : `Alternatif jawaban benar #${oIdx + 1}`
                        }
                        className="flex-1 text-xs font-bold p-2.5 rounded-xl bg-siqap-cream/60 border border-siqap-border text-siqap-navy focus:outline-none focus:border-siqap-orange"
                      />
                      {q.options.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveOptionItem(qIdx, oIdx, 1)}
                          className="p-1.5 text-quiz-red hover:text-quiz-red-dark cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : q.type === "puzzle" ? (
                <div className="space-y-4 mb-4 bg-white border-2 border-siqap-border rounded-2xl p-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-siqap-navy mb-1.5">
                        Tingkat Kesulitan Puzzle
                      </label>
                      <select
                        value={q.options[0]?.text || "3"}
                        onChange={(e) => handleOptionTextChange(qIdx, 0, e.target.value)}
                        className="w-full text-xs font-bold p-2.5 rounded-xl bg-siqap-cream border border-siqap-border text-siqap-navy focus:outline-none"
                      >
                        <option value="3">3×3 · 9 Keping (Mudah / SD)</option>
                        <option value="4">4×4 · 16 Keping (Sulit / SMP)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-siqap-navy mb-1.5">
                        Sumber Gambar Puzzle
                      </label>
                      <select
                        value={q.imageUrl ? "custom" : q.options[0]?.icon || "sd-park"}
                        onChange={(e) => {
                          const val = e.target.value;
                          handleOptionIconChange(qIdx, 0, val);
                          if (val !== "custom") {
                            handleImageUrlChange(qIdx, undefined);
                          }
                        }}
                        className="w-full text-xs font-bold p-2.5 rounded-xl bg-siqap-cream border border-siqap-border text-siqap-navy focus:outline-none"
                      >
                        <option value="custom">Upload Gambar Sendiri / URL</option>
                        <option value="sd-park">Ilustrasi: Taman &amp; Sekolah Ceria (SD)</option>
                        <option value="smp-space">Ilustrasi: Tata Surya &amp; Sains (SMP)</option>
                      </select>
                    </div>
                  </div>

                  {/* Upload Custom Image or Paste Image URL */}
                  <div className="rounded-xl border-2 border-dashed border-siqap-border bg-siqap-cream/50 p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-siqap-navy inline-flex items-center gap-1.5">
                        <ImageIcon className="w-4 h-4 text-siqap-orange" />
                        <span>Upload Foto/Gambar untuk Dijadikan Puzzle</span>
                      </span>
                      <div className="flex items-center gap-2">
                        <label className="px-3 py-1.5 rounded-lg bg-siqap-orange hover:bg-siqap-orange-hover text-siqap-navy font-black text-xs inline-flex items-center gap-1.5 cursor-pointer transition">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{q.imageUrl ? "Ganti Gambar" : "Pilih Gambar"}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0] ?? null;
                              void handlePuzzleFileUpload(qIdx, file);
                              e.target.value = "";
                            }}
                          />
                        </label>
                        {q.imageUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              handleImageUrlChange(qIdx, undefined);
                              handleOptionIconChange(qIdx, 0, "sd-park");
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-white border border-siqap-border text-quiz-red hover:bg-quiz-red/10 font-bold text-xs cursor-pointer transition"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                    </div>

                    <input
                      type="url"
                      value={q.imageUrl?.startsWith("data:") ? "" : q.imageUrl || ""}
                      onChange={(e) => {
                        const url = e.target.value.trim();
                        handleImageUrlChange(qIdx, url || undefined);
                        if (url) handleOptionIconChange(qIdx, 0, "custom");
                      }}
                      placeholder="Atau tempel link gambar (https://...) di sini"
                      className="w-full text-xs font-semibold px-3 py-2 rounded-lg bg-white border border-siqap-border text-siqap-navy placeholder:text-siqap-muted focus:outline-none focus:border-siqap-orange"
                    />

                    {q.imageUrl && (
                      <div className="flex flex-col sm:flex-row items-center gap-4 pt-1">
                        <div className="relative w-36 h-36 rounded-xl overflow-hidden border-2 border-siqap-navy shadow-md shrink-0 bg-siqap-navy">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={q.imageUrl}
                            alt="Preview gambar puzzle"
                            className="w-full h-full object-cover"
                          />
                          {/* Grid slice overlay preview */}
                          <div
                            className="absolute inset-0 grid pointer-events-none"
                            style={{
                              gridTemplateColumns: `repeat(${q.options[0]?.text === "4" ? 4 : 3}, minmax(0, 1fr))`,
                              gridTemplateRows: `repeat(${q.options[0]?.text === "4" ? 4 : 3}, minmax(0, 1fr))`,
                            }}
                          >
                            {Array.from({
                              length: (q.options[0]?.text === "4" ? 4 : 3) ** 2,
                            }).map((_, cellIdx) => (
                              <div
                                key={cellIdx}
                                className="border border-white/70"
                              />
                            ))}
                          </div>
                        </div>
                        <div className="text-xs text-siqap-muted space-y-1 text-center sm:text-left">
                          <p className="font-black text-siqap-navy">
                            Gambar siap dipotong menjadi{" "}
                            {q.options[0]?.text === "4" ? "16 keping (4×4)" : "9 keping (3×3)"}!
                          </p>
                          <p>
                            Saat kuis dimulai, gambar ini otomatis diacak dan peserta harus menyusunnya kembali menjadi gambar utuh.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : q.type === "memory" ? (
                <div className="space-y-4 mb-4">
                  {/* Memory Image + Memorize Duration Box */}
                  <div className="bg-white border-2 border-siqap-orange/60 rounded-2xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-black text-siqap-navy uppercase tracking-wider block">
                          Gambar yang Harus Dihafal Peserta
                        </span>
                        <span className="text-[11px] font-semibold text-siqap-muted">
                          Gambar tampil utuh dulu beberapa detik, lalu otomatis ditutup saat pertanyaan muncul.
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-siqap-muted">Durasi Hafal:</span>
                        <select
                          value={q.options[0]?.icon || "8"}
                          onChange={(e) => handleOptionIconChange(qIdx, 0, e.target.value)}
                          className="text-xs font-black px-2.5 py-1.5 rounded-xl bg-siqap-cream border border-siqap-border text-siqap-navy focus:outline-none"
                        >
                          <option value="5">5 Detik</option>
                          <option value="8">8 Detik</option>
                          <option value="10">10 Detik</option>
                          <option value="15">15 Detik</option>
                        </select>
                      </div>
                    </div>

                    <div className="rounded-xl border-2 border-dashed border-siqap-border bg-siqap-cream/50 p-3 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-siqap-navy inline-flex items-center gap-1.5">
                          <ImageIcon className="w-4 h-4 text-siqap-orange" />
                          <span>Upload Gambar Hafalan (JPG/PNG/WebP)</span>
                        </span>
                        <div className="flex items-center gap-2">
                          <label className="px-3 py-1.5 rounded-lg bg-siqap-orange hover:bg-siqap-orange-hover text-siqap-navy font-black text-xs inline-flex items-center gap-1.5 cursor-pointer transition">
                            <Upload className="w-3.5 h-3.5" />
                            <span>{q.imageUrl ? "Ganti Gambar" : "Upload Gambar"}</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0] ?? null;
                                void handleQuestionImageUpload(qIdx, file);
                                e.target.value = "";
                              }}
                            />
                          </label>
                          {q.imageUrl && (
                            <button
                              type="button"
                              onClick={() => handleImageUrlChange(qIdx, undefined)}
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-siqap-border text-quiz-red hover:bg-quiz-red/10 font-bold text-xs cursor-pointer transition"
                            >
                              Hapus
                            </button>
                          )}
                        </div>
                      </div>

                      <input
                        type="url"
                        value={q.imageUrl?.startsWith("data:") ? "" : q.imageUrl || ""}
                        onChange={(e) =>
                          handleImageUrlChange(qIdx, e.target.value.trim() || undefined)
                        }
                        placeholder="Atau tempel link gambar (https://...) yang ingin dihafal"
                        className="w-full text-xs font-semibold px-3 py-2 rounded-lg bg-white border border-siqap-border text-siqap-navy placeholder:text-siqap-muted focus:outline-none focus:border-siqap-orange"
                      />

                      {q.imageUrl && (
                        <div className="pt-1">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={q.imageUrl}
                            alt={`Preview gambar hafalan nomor ${qIdx + 1}`}
                            className="max-h-52 w-auto mx-auto rounded-xl border-2 border-siqap-navy object-contain bg-white shadow-sm"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 4 Multiple-Choice Answers about the memorized image */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {q.options.map((opt, oIdx) => {
                      const isCorrect = q.correctIndexes.includes(oIdx);
                      const badge = OPTION_BADGES[oIdx % OPTION_BADGES.length];
                      return (
                        <div
                          key={oIdx}
                          className={`p-3 rounded-2xl border-2 flex items-center space-x-2.5 transition ${
                            isCorrect
                              ? "bg-quiz-green/10 border-quiz-green ring-2 ring-quiz-green/20"
                              : "bg-white border-siqap-border"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleCorrectIndexToggle(qIdx, oIdx)}
                            title="Tandai sebagai jawaban benar"
                            className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs shrink-0 border transition cursor-pointer ${
                              isCorrect
                                ? "bg-quiz-green text-siqap-navy-dark border-quiz-green shadow-md"
                                : badge.color
                            }`}
                          >
                            {isCorrect ? "✓" : badge.label}
                          </button>
                          <input
                            type="text"
                            value={opt.text}
                            onChange={(e) => handleOptionTextChange(qIdx, oIdx, e.target.value)}
                            placeholder={`Pilihan ${badge.label}...`}
                            className="flex-1 text-xs font-bold text-siqap-navy-dark bg-transparent focus:outline-none"
                          />
                        </div>
                      );
                    })}
                      </div>
                </div>
              ) : q.type === "image_match" ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                  {q.options.map((opt, oIdx) => {
                    const isCorrect = q.correctIndexes.includes(oIdx);
                    return (
                      <div
                        key={oIdx}
                        className={`p-3 rounded-2xl border-2 flex items-center space-x-2.5 transition ${
                          isCorrect
                            ? "bg-quiz-green/10 border-quiz-green ring-2 ring-quiz-green/20"
                            : "bg-white border-siqap-border"
                        }`}
                      >
                        <select
                          value={opt.icon || "☀️"}
                          onChange={(e) => handleOptionIconChange(qIdx, oIdx, e.target.value)}
                          className="text-2xl bg-siqap-cream border border-siqap-border rounded-xl px-1.5 py-1"
                        >
                          {QUICK_EMOJIS.map((em) => (
                            <option key={em} value={em}>
                              {em}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={opt.text}
                          onChange={(e) => handleOptionTextChange(qIdx, oIdx, e.target.value)}
                          placeholder={`Nama gambar ${oIdx + 1}`}
                          className="flex-1 text-xs font-bold text-siqap-navy-dark bg-transparent focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleCorrectIndexToggle(qIdx, oIdx)}
                          aria-pressed={isCorrect}
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black transition ${
                            isCorrect
                              ? "bg-quiz-green text-siqap-navy shadow-sm"
                              : "border-2 border-siqap-muted/70 hover:border-quiz-green"
                          }`}
                        >
                          {isCorrect ? "✓" : ""}
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                  {q.options.map((opt, oIdx) => {
                    const isCorrect = q.correctIndexes.includes(oIdx);
                    const badge = OPTION_BADGES[oIdx % OPTION_BADGES.length];

                    return (
                      <div
                        key={oIdx}
                        className={`p-3 rounded-2xl border-2 flex items-center space-x-3 transition ${
                          isCorrect
                            ? "bg-quiz-green/10 border-quiz-green ring-2 ring-quiz-green/20"
                            : "bg-white border-siqap-border"
                        }`}
                      >
                        <span className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs shrink-0 shadow-sm border ${badge.color}`}>
                          {badge.label}
                        </span>

                        <input
                          type="text"
                          value={opt.text}
                          onChange={(e) => handleOptionTextChange(qIdx, oIdx, e.target.value)}
                          placeholder={`Teks jawaban ${badge.label}`}
                          className="flex-1 min-w-0 h-10 text-xs font-bold text-siqap-navy-dark bg-transparent focus:outline-none"
                        />

                        <button
                          type="button"
                          onClick={() => handleCorrectIndexToggle(qIdx, oIdx)}
                          aria-pressed={isCorrect}
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black transition ${
                            isCorrect
                              ? "bg-quiz-green text-siqap-navy shadow-sm"
                              : "border-2 border-siqap-muted/70 hover:border-quiz-green"
                          }`}
                          title={isCorrect ? "Kunci jawaban benar" : "Jadikan kunci jawaban"}
                        >
                          {isCorrect ? "✓" : ""}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Explanation Field */}
              <div>
                <label className="block text-xs font-bold text-siqap-orange-dark uppercase tracking-wider mb-1">
                  Pembahasan Materi (Muncul otomatis setelah soal dijawab)
                </label>
                <input
                  type="text"
                  value={q.explanation || ""}
                  onChange={(e) => handleExplanationChange(qIdx, e.target.value)}
                  placeholder="Ulasan edukatif kenapa jawaban tersebut yang benar..."
                  className="w-full text-xs font-medium p-2.5 rounded-xl bg-white border border-siqap-border text-siqap-navy-dark placeholder:text-siqap-muted focus:outline-none focus:border-siqap-orange transition"
                />
              </div>
                </>
              )}
            </div>
            );
          })}

          <button
            type="button"
            onClick={handleAddQuestion}
            className="w-full py-4 border-2 border-dashed border-siqap-orange/50 hover:border-siqap-orange bg-siqap-cream/60 hover:bg-siqap-cream rounded-3xl font-black text-siqap-navy flex items-center justify-center space-x-2 transition cursor-pointer text-sm shadow-sm"
          >
            <Plus className="w-5 h-5 text-siqap-orange" />
            <span>Tambah Pertanyaan Manual</span>
          </button>
        </div>
      </main>

      {/* AI Quiz Generator Modal */}
      {isAiModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIsAiModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ai-generator-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-siqap-cream border-3 border-siqap-orange rounded-3xl p-6 sm:p-8 shadow-2xl relative"
          >
            <div className="flex items-center justify-between pb-4 border-b border-siqap-border mb-4">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-lg bg-siqap-orange text-siqap-navy flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <h3 id="ai-generator-title" className="text-lg font-black text-siqap-navy">
                  AI Quiz Generator
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAiModalOpen(false)}
                aria-label="Tutup generator AI"
                className="p-1.5 text-siqap-muted hover:text-siqap-navy rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {aiError && (
              <div className="mb-4 p-3 bg-quiz-red/15 border border-quiz-red/40 text-quiz-red-dark rounded-xl text-xs font-semibold flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-quiz-red-dark" />
                <span>{aiError}</span>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-black text-siqap-navy uppercase tracking-wider mb-1.5">
                  Topik Kuis
                </label>
                <input
                  type="text"
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                  placeholder="Contoh: Jaringan Komputer, Tata Surya, Kemerdekaan RI"
                  className="w-full text-xs font-bold p-3 rounded-xl bg-white border-2 border-siqap-border text-siqap-navy focus:outline-none focus:border-siqap-orange transition"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-black text-siqap-navy uppercase tracking-wider">
                    Import File PDF atau Tempel Teks Materi
                  </label>
                  <label className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-siqap-navy hover:bg-siqap-navy-dark text-white text-[11px] font-bold cursor-pointer transition shadow-sm">
                    {isParsingPdf ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Membaca PDF...</span>
                      </>
                    ) : (
                      <>
                        <FileUp className="w-3.5 h-3.5 text-siqap-orange" />
                        <span>Pilih File PDF</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      onChange={handlePdfUpload}
                      disabled={isParsingPdf}
                      className="hidden"
                    />
                  </label>
                </div>

                {pdfInfo && (
                  <div className="mb-2 p-2.5 rounded-xl bg-quiz-green/15 border border-quiz-green/40 text-quiz-green-dark text-[11px] font-bold flex items-center space-x-2">
                    <FileText className="w-4 h-4 shrink-0" />
                    <span>{pdfInfo}</span>
                  </div>
                )}

                <textarea
                  rows={3}
                  value={aiText}
                  onChange={(e) => setAiText(e.target.value)}
                  placeholder="Pilih file PDF di atas atau tempelkan paragraf materi kuliah, artikel, atau modul ajar..."
                  className="w-full text-xs font-medium p-3 rounded-xl bg-white border-2 border-siqap-border text-siqap-navy-dark focus:outline-none focus:border-siqap-orange transition"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-siqap-muted uppercase mb-1">
                    Jumlah Soal
                  </label>
                  <select
                    value={aiCount}
                    onChange={(e) => setAiCount(Number(e.target.value))}
                    className="w-full text-xs font-bold p-2.5 rounded-xl bg-white border border-siqap-border text-siqap-navy focus:outline-none"
                  >
                    <option value={3}>3 Butir Soal</option>
                    <option value={5}>5 Butir Soal</option>
                    <option value={10}>10 Butir Soal</option>
                    <option value={15}>15 Butir Soal</option>
                    <option value={20}>20 Butir Soal</option>
                    <option value={30}>30 Butir Soal</option>
                    <option value={40}>40 Butir Soal</option>
                    <option value={50}>50 Butir Soal (Maks)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-siqap-muted uppercase mb-1">
                    Tingkat Kesulitan
                  </label>
                  <select
                    value={aiDifficulty}
                    onChange={(e) =>
                      setAiDifficulty(e.target.value as "easy" | "medium" | "hard")
                    }
                    className="w-full text-xs font-bold p-2.5 rounded-xl bg-white border border-siqap-border text-siqap-navy focus:outline-none"
                  >
                    <option value="easy">Mudah</option>
                    <option value="medium">Sedang</option>
                    <option value="hard">Sulit</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-siqap-muted uppercase mb-1">
                    Durasi per Soal
                  </label>
                  <select
                    value={aiTimeLimit}
                    onChange={(e) => setAiTimeLimit(Number(e.target.value))}
                    className="w-full text-xs font-bold p-2.5 rounded-xl bg-white border border-siqap-border text-siqap-navy focus:outline-none"
                  >
                    <option value={10}>10 Detik</option>
                    <option value={15}>15 Detik (Standar)</option>
                    <option value={20}>20 Detik</option>
                    <option value={30}>30 Detik</option>
                    <option value={60}>60 Detik (1 Menit)</option>
                  </select>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleGenerateAi}
                  disabled={isGenerating}
                  className="w-full py-3 rounded-2xl bg-siqap-orange hover:bg-siqap-orange-hover disabled:opacity-50 text-siqap-navy font-black text-xs flex items-center justify-center space-x-2 shadow-lg shadow-siqap-orange/25 transition cursor-pointer"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>AI Sedang Membuat Soal & Pembahasan...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Generate Soal Otomatis Sekarang</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
