"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, Gamepad2, Play, Sparkles } from "lucide-react";
import {
  EducationLevel,
  GameModeId,
  LEVEL_GAMES,
} from "@/components/games/games-data";
import { PuzzleGame } from "@/components/games/PuzzleGame";
import { MemoryImageGame } from "@/components/games/MemoryImageGame";
import { ImageMatchGame } from "@/components/games/ImageMatchGame";
import { EssayQuizGame } from "@/components/games/EssayQuizGame";
import { MultipleChoiceGame } from "@/components/games/MultipleChoiceGame";
import { MatchingArenaGame } from "@/components/games/MatchingArenaGame";
import {
  SiqapMascot,
  CartoonStar,
  CartoonTrophy,
} from "@/components/CartoonMascots";

const LEVEL_TABS: { id: EducationLevel; label: string; desc: string }[] = [
  { id: "SD", label: "Games SD", desc: "Puzzle Mudah · Tarik Garis · Cocokkan Gambar" },
  { id: "SMP", label: "Games SMP", desc: "Puzzle Sulit · Esai · Menghafal Gambar · ABCD" },
  { id: "SMA", label: "Games SMA", desc: "ABCD · Esai · Tarik Garis" },
];

export default function GamesArenaPage() {
  const [selectedLevel, setSelectedLevel] = useState<EducationLevel>("SD");
  const [activeGame, setActiveGame] = useState<GameModeId | null>(null);

  const games = LEVEL_GAMES[selectedLevel];

  return (
    <div className="min-h-screen bg-siqap-sand text-siqap-navy flex flex-col">
      {/* Header */}
      <header className="border-b-2 border-siqap-orange bg-siqap-navy text-white sticky top-0 z-50 shadow-md">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Link
              href="/"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
              aria-label="Kembali ke beranda"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="flex items-center space-x-2">
              <Gamepad2 className="w-5 h-5 text-siqap-orange" />
              <span className="font-brand text-2xl tracking-[0.06em] text-siqap-orange leading-none">
                SIQAP
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-white/80 border-l border-white/20 pl-2">
                Arena Games
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <Link
              href="/join"
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition"
            >
              Gabung PIN
            </Link>
            <Link
              href="/quizzes/create"
              className="px-3.5 py-2 rounded-xl bg-siqap-orange hover:bg-siqap-orange-hover text-siqap-navy font-black text-xs transition"
            >
              Buat Kuis
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-8 space-y-8">
        {activeGame ? (
          <div>
            {activeGame === "puzzle-easy" && (
              <PuzzleGame
                mode="sd"
                title="Puzzle Gambar SD (1 Menit)"
                onBack={() => setActiveGame(null)}
              />
            )}
            {activeGame === "puzzle-hard" && (
              <PuzzleGame
                mode="smp"
                title="Puzzle Lebih Sulit SMP (1 Menit)"
                onBack={() => setActiveGame(null)}
              />
            )}
            {activeGame === "memory-image" && (
              <MemoryImageGame onBack={() => setActiveGame(null)} />
            )}
            {activeGame === "image-match" && (
              <ImageMatchGame onBack={() => setActiveGame(null)} />
            )}
            {activeGame === "essay" && (selectedLevel === "SMP" || selectedLevel === "SMA") && (
              <EssayQuizGame level={selectedLevel} onBack={() => setActiveGame(null)} />
            )}
            {activeGame === "abcd" && (selectedLevel === "SMP" || selectedLevel === "SMA") && (
              <MultipleChoiceGame level={selectedLevel} onBack={() => setActiveGame(null)} />
            )}
            {activeGame === "matching" && (selectedLevel === "SD" || selectedLevel === "SMA") && (
              <MatchingArenaGame level={selectedLevel} onBack={() => setActiveGame(null)} />
            )}
          </div>
        ) : (
          <>
            {/* Hero Title */}
            <div className="bg-siqap-navy text-white rounded-3xl p-6 sm:p-8 border-2 border-siqap-orange shadow-xl flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="space-y-2 text-center md:text-left">
                <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-siqap-orange/20 border border-siqap-orange text-siqap-orange text-xs font-black uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>3 Kategori Tingkatan</span>
                </span>
                <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
                  Pilih Games Sesuai Jenjangmu!
                </h1>
                <p className="text-sm text-siqap-peach max-w-xl">
                  Tersedia kategori <strong>SD</strong>, <strong>SMP</strong>, dan{" "}
                  <strong>SMA</strong> dengan permainan edukatif interaktif yang seru.
                </p>
              </div>
              <div className="flex items-center space-x-2 shrink-0">
                <CartoonStar size={40} />
                <SiqapMascot size={86} />
                <CartoonTrophy size={44} />
              </div>
            </div>

            {/* 3 Level Category Tabs (SD, SMP, SMA) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {LEVEL_TABS.map((tab) => {
                const isActive = selectedLevel === tab.id;
                return (
                  <motion.button
                    key={tab.id}
                    type="button"
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setSelectedLevel(tab.id)}
                    className={`p-4 rounded-2xl border-2 text-left transition cursor-pointer shadow-sm ${
                      isActive
                        ? "bg-siqap-navy text-white border-siqap-orange shadow-lg"
                        : "bg-white text-siqap-navy border-siqap-border hover:border-siqap-orange-dark"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-black">{tab.label}</span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-black ${
                          isActive
                            ? "bg-siqap-orange text-siqap-navy"
                            : "bg-siqap-cream text-siqap-orange-dark"
                        }`}
                      >
                        {LEVEL_GAMES[tab.id].length} Game
                      </span>
                    </div>
                    <p
                      className={`text-xs mt-1 font-medium ${
                        isActive ? "text-siqap-peach" : "text-siqap-muted"
                      }`}
                    >
                      {tab.desc}
                    </p>
                  </motion.button>
                );
              })}
            </div>

            {/* Games Grid for Selected Level */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {games.map((game, idx) => (
                <motion.div
                  key={`${selectedLevel}-${game.id}`}
                  initial={{ opacity: 0, y: 20, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ delay: idx * 0.07 }}
                  whileHover={{ y: -6, scale: 1.01 }}
                  className="bg-siqap-cream border-2 border-siqap-border hover:border-siqap-orange-dark rounded-3xl p-6 shadow-md hover:shadow-xl flex flex-col justify-between transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-siqap-muted uppercase">
                        {selectedLevel} · #{idx + 1}
                      </span>
                      <span
                        className={`px-3 py-1 rounded-full text-[11px] font-black ${game.accentClass}`}
                      >
                        {game.badge}
                      </span>
                    </div>
                    <h2 className="text-xl font-black text-siqap-navy">
                      {game.title}
                    </h2>
                    <p className="text-xs font-medium text-siqap-muted leading-relaxed">
                      {game.subtitle}
                    </p>
                  </div>

                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setActiveGame(game.id)}
                    className="mt-6 w-full py-3 rounded-xl bg-siqap-orange hover:bg-siqap-orange-hover text-siqap-navy font-black text-xs flex items-center justify-center space-x-2 shadow-md cursor-pointer transition"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Mainkan Sekarang</span>
                  </motion.button>
                </motion.div>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
