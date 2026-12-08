import { getSocket } from "./socket";
import { useHostStore } from "./store";

export interface HostArenaQuestionPayload {
  type: "multiple_choice" | "true_false" | "matching" | "essay" | "image_match" | "puzzle" | "memory";
  text: string;
  imageUrl?: string;
  options: { text: string; matchText?: string; icon?: string }[];
  correctIndexes: number[];
  timeLimitSec: number;
  pointsMode?: "standard" | "double" | "none";
  explanation?: string;
}

/**
 * Saves an Arena Games quiz to `/api/quizzes`, opens a live realtime session
 * via `host:create`, stores the host token, and returns the 6-digit PIN so
 * the caller can route straight to `/host/[pin]`.
 */
export async function launchArenaAsHost(payload: {
  title: string;
  description?: string;
  questions: HostArenaQuestionPayload[];
}): Promise<string> {
  const res = await fetch("/api/quizzes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: payload.title,
      description: payload.description || "",
      questions: payload.questions.map((q) => ({
        ...q,
        pointsMode: q.pointsMode ?? "standard",
      })),
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Gagal menyiapkan kuis untuk sesi Host.");
  }

  const socket = getSocket();
  if (!socket.connected) {
    socket.connect();
  }

  return new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("Server realtime tidak merespons. Pastikan server aktif."));
    }, 10000);

    socket.emit("host:create", { quizId: data.id }, (ack) => {
      clearTimeout(timer);
      if (ack.ok) {
        useHostStore.getState().setHostInfo(ack.pin, ack.hostToken);
        resolve(ack.pin);
      } else {
        reject(new Error(ack.message || "Gagal membuat ruang PIN Host."));
      }
    });
  });
}
