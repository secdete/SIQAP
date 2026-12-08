export type EducationLevel = "SD" | "SMP" | "SMA";

export type GameModeId =
  | "puzzle-easy"
  | "puzzle-hard"
  | "matching"
  | "image-match"
  | "memory-image"
  | "essay"
  | "abcd";

export interface GameCardMeta {
  id: GameModeId;
  title: string;
  subtitle: string;
  badge: string;
  accentClass: string;
}

export const LEVEL_GAMES: Record<EducationLevel, GameCardMeta[]> = {
  SD: [
    {
      id: "puzzle-easy",
      title: "Puzzle Gambar",
      subtitle: "Upload gambar sendiri, pilih jumlah potongan (2×2–4×4), susun dalam 1 menit!",
      badge: "Upload · 1 Menit",
      accentClass: "bg-quiz-yellow text-siqap-navy-dark",
    },
    {
      id: "matching",
      title: "Tarik Garis",
      subtitle: "Mencocokkan jawaban yang tepat dengan menarik garis interaktif.",
      badge: "Interaktif",
      accentClass: "bg-siqap-orange text-siqap-navy",
    },
    {
      id: "image-match",
      title: "Cocokkan Soal & Gambar",
      subtitle: "Cocokkan soal dengan gambarnya yang paling sesuai.",
      badge: "Visual",
      accentClass: "bg-quiz-green text-siqap-navy-dark",
    },
  ],
  SMP: [
    {
      id: "puzzle-hard",
      title: "Puzzle Lebih Sulit",
      subtitle: "Upload gambar sendiri dengan rasio keping lebih kecil (4×4–6×6) dalam 1 menit!",
      badge: "Sulit · 1 Menit",
      accentClass: "bg-quiz-purple text-white",
    },
    {
      id: "essay",
      title: "Kuis Esai",
      subtitle: "Matematika, B. Indonesia, IPA, IPS · pilih 5 sampai 100 soal.",
      badge: "4 Mapel · 5–100 Soal",
      accentClass: "bg-siqap-navy text-white",
    },
    {
      id: "memory-image",
      title: "Menghafal Gambar",
      subtitle: "Hafal 1 gambar lalu jawab soalnya — bisa upload gambar & buat kuis memori sendiri!",
      badge: "Tes Memori",
      accentClass: "bg-quiz-green text-siqap-navy-dark",
    },
    {
      id: "abcd",
      title: "Pilihan Ganda (ABCD)",
      subtitle: "Matematika, B. Indonesia, IPA, IPS · pilih 5 sampai 100 soal.",
      badge: "4 Mapel · 5–100 Soal",
      accentClass: "bg-quiz-red text-white",
    },
  ],
  SMA: [
    {
      id: "abcd",
      title: "Pilihan Ganda (ABCD)",
      subtitle: "Matematika, B. Indonesia, IPA, IPS, Fisika, Geografi · pilih 5–100 soal.",
      badge: "6 Mapel · 5–100 Soal",
      accentClass: "bg-quiz-red text-white",
    },
    {
      id: "essay",
      title: "Kuis Esai",
      subtitle: "Matematika, B. Indonesia, IPA, IPS, Fisika, Geografi · pilih 5–100 soal.",
      badge: "6 Mapel · 5–100 Soal",
      accentClass: "bg-siqap-navy text-white",
    },
    {
      id: "matching",
      title: "Tarik Garis",
      subtitle: "Menarik garis dan mencocokkan soal dengan jawaban yang tepat.",
      badge: "Interaktif",
      accentClass: "bg-siqap-orange text-siqap-navy",
    },
  ],
};

// ---------------------------------------------------------------------------
// 1. Matching (Tarik Garis) datasets for SD & SMA
// ---------------------------------------------------------------------------
export interface MatchingRound {
  prompt: string;
  pairs: { left: string; right: string }[];
}

export const MATCHING_DATA: Record<"SD" | "SMA", MatchingRound[]> = {
  SD: [
    {
      prompt: "Jodohkan hewan dengan makanannya!",
      pairs: [
        { left: "Kelinci", right: "Wortel" },
        { left: "Kucing", right: "Ikan" },
        { left: "Sapi", right: "Rumput" },
        { left: "Monyet", right: "Pisang" },
      ],
    },
    {
      prompt: "Jodohkan pulau dengan provinsi/kota terkenal di Indonesia!",
      pairs: [
        { left: "Sumatera Utara", right: "Danau Toba" },
        { left: "Jawa Barat", right: "Angklung" },
        { left: "Bali", right: "Tari Kecak" },
      ],
    },
    {
      prompt: "Jodohkan benda dengan wujud zatnya!",
      pairs: [
        { left: "Batu", right: "Padat" },
        { left: "Air minum", right: "Cair" },
        { left: "Udara balon", right: "Gas" },
        { left: "Es batu", right: "Padat (beku)" },
      ],
    },
    {
      prompt: "Jodohkan profesi dengan tempat kerjanya!",
      pairs: [
        { left: "Dokter", right: "Rumah Sakit" },
        { left: "Guru", right: "Sekolah" },
        { left: "Pilot", right: "Pesawat" },
        { left: "Nelayan", right: "Laut" },
      ],
    },
  ],
  SMA: [
    {
      prompt: "Jodohkan besaran Fisika dengan rumusnya!",
      pairs: [
        { left: "Gaya (F)", right: "m × a" },
        { left: "Energi Kinetik", right: "½ m v²" },
        { left: "Hukum Ohm (V)", right: "I × R" },
        { left: "Kecepatan (v)", right: "s / t" },
      ],
    },
    {
      prompt: "Jodohkan organel sel dengan fungsinya!",
      pairs: [
        { left: "Mitokondria", right: "Penghasil energi (ATP)" },
        { left: "Ribosom", right: "Sintesis protein" },
        { left: "Kloroplas", right: "Tempat fotosintesis" },
        { left: "Nukleus", right: "Pengendali aktivitas sel" },
      ],
    },
    {
      prompt: "Jodohkan senyawa kimia dengan rumus kimianya!",
      pairs: [
        { left: "Air", right: "H₂O" },
        { left: "Garam Dapur", right: "NaCl" },
        { left: "Karbon Dioksida", right: "CO₂" },
        { left: "Asam Klorida", right: "HCl" },
      ],
    },
    {
      prompt: "Jodohkan istilah Ekonomi dengan pengertiannya!",
      pairs: [
        { left: "Inflasi", right: "Kenaikan harga umum" },
        { left: "Ekspor", right: "Jual barang ke luar negeri" },
        { left: "Impor", right: "Beli barang dari luar negeri" },
        { left: "PDB", right: "Total output dalam negeri" },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 2. Cocokkan Soal dengan Gambar (SD)
// ---------------------------------------------------------------------------
export interface ImageMatchOption {
  label: string;
  emoji: string;
  bgClass: string;
}

export interface ImageMatchQuestion {
  prompt: string;
  options: ImageMatchOption[];
  correctIndex: number;
  explanation: string;
}

export const SD_IMAGE_MATCH_DATA: ImageMatchQuestion[] = [
  {
    prompt: "Manakah gambar benda langit yang menjadi pusat tata surya kita?",
    options: [
      { label: "Matahari", emoji: "☀️", bgClass: "bg-quiz-yellow/20 border-quiz-yellow" },
      { label: "Bulan", emoji: "🌙", bgClass: "bg-quiz-purple/15 border-quiz-purple" },
      { label: "Bumi", emoji: "🌍", bgClass: "bg-quiz-green/15 border-quiz-green" },
      { label: "Bintang Jatuh", emoji: "☄️", bgClass: "bg-quiz-red/15 border-quiz-red" },
    ],
    correctIndex: 0,
    explanation: "Matahari adalah bintang yang menjadi pusat tata surya.",
  },
  {
    prompt: "Manakah hewan pemakan tumbuhan (herbivora) yang berleher panjang?",
    options: [
      { label: "Singa", emoji: "🦁", bgClass: "bg-quiz-red/15 border-quiz-red" },
      { label: "Jerapah", emoji: "🦒", bgClass: "bg-quiz-yellow/20 border-quiz-yellow" },
      { label: "Hiu", emoji: "🦈", bgClass: "bg-quiz-purple/15 border-quiz-purple" },
      { label: "Elang", emoji: "🦅", bgClass: "bg-quiz-green/15 border-quiz-green" },
    ],
    correctIndex: 1,
    explanation: "Jerapah adalah hewan herbivora berleher panjang pemakan daun.",
  },
  {
    prompt: "Manakah alat transportasi yang berjalan di atas rel?",
    options: [
      { label: "Pesawat", emoji: "✈️", bgClass: "bg-quiz-purple/15 border-quiz-purple" },
      { label: "Kapal Laut", emoji: "🚢", bgClass: "bg-quiz-green/15 border-quiz-green" },
      { label: "Kereta Api", emoji: "🚆", bgClass: "bg-quiz-yellow/20 border-quiz-yellow" },
      { label: "Sepeda", emoji: "🚲", bgClass: "bg-quiz-red/15 border-quiz-red" },
    ],
    correctIndex: 2,
    explanation: "Kereta api melaju di atas lintasan rel khusus.",
  },
  {
    prompt: "Manakah buah yang kaya vitamin C dan berwarna oranye?",
    options: [
      { label: "Anggur", emoji: "🍇", bgClass: "bg-quiz-purple/15 border-quiz-purple" },
      { label: "Semangka", emoji: "🍉", bgClass: "bg-quiz-red/15 border-quiz-red" },
      { label: "Pisang", emoji: "🍌", bgClass: "bg-quiz-yellow/20 border-quiz-yellow" },
      { label: "Jeruk", emoji: "🍊", bgClass: "bg-siqap-orange/20 border-siqap-orange" },
    ],
    correctIndex: 3,
    explanation: "Jeruk berwarna oranye dan dikenal kaya akan vitamin C.",
  },
  {
    prompt: "Manakah alat musik tradisional atau modern yang dimainkan dengan cara dipetik?",
    options: [
      { label: "Gitar", emoji: "🎸", bgClass: "bg-siqap-orange/20 border-siqap-orange" },
      { label: "Drum", emoji: "🥁", bgClass: "bg-quiz-red/15 border-quiz-red" },
      { label: "Terompet", emoji: "🎺", bgClass: "bg-quiz-yellow/20 border-quiz-yellow" },
      { label: "Piano", emoji: "🎹", bgClass: "bg-quiz-purple/15 border-quiz-purple" },
    ],
    correctIndex: 0,
    explanation: "Gitar memiliki senar yang dimainkan dengan cara dipetik.",
  },
  {
    prompt: "Manakah benda yang digunakan untuk melindungi kita dari air hujan?",
    options: [
      { label: "Kacamata Hitam", emoji: "🕶️", bgClass: "bg-quiz-yellow/20 border-quiz-yellow" },
      { label: "Payung", emoji: "☂️", bgClass: "bg-quiz-purple/15 border-quiz-purple" },
      { label: "Bola", emoji: "⚽", bgClass: "bg-quiz-green/15 border-quiz-green" },
      { label: "Buku", emoji: "📚", bgClass: "bg-quiz-red/15 border-quiz-red" },
    ],
    correctIndex: 1,
    explanation: "Payung melindungi tubuh kita agar tidak kehujanan.",
  },
];

// ---------------------------------------------------------------------------
// 3. Menghafal Gambar (SMP)
// ---------------------------------------------------------------------------
export interface MemoryPair {
  id: string;
  emoji: string;
  label: string;
}

export const SMP_MEMORY_PAIRS: MemoryPair[] = [
  { id: "atom", emoji: "⚛️", label: "Atom" },
  { id: "microscope", emoji: "🔬", label: "Mikroskop" },
  { id: "dna", emoji: "🧬", label: "DNA" },
  { id: "magnet", emoji: "🧲", label: "Magnet" },
  { id: "planet", emoji: "🪐", label: "Saturnus" },
  { id: "volcano", emoji: "🌋", label: "Vulkanik" },
];

// ---------------------------------------------------------------------------
// 4. Esai (SMP & SMA)
// ---------------------------------------------------------------------------
export interface EssayQuestion {
  prompt: string;
  acceptedKeywords: string[];
  sampleAnswer: string;
  hint: string;
}

export const ESSAY_DATA: Record<"SMP" | "SMA", EssayQuestion[]> = {
  SMP: [
    {
      prompt: "Apa nama proses tumbuhan hijau membuat makanan sendiri menggunakan cahaya matahari?",
      acceptedKeywords: ["fotosintesis"],
      sampleAnswer: "Fotosintesis",
      hint: "Diawali huruf F (1 kata).",
    },
    {
      prompt: "Siapakah proklamator sekaligus Presiden pertama Republik Indonesia?",
      acceptedKeywords: ["soekarno", "sukarno", "ir. soekarno", "ir soekarno"],
      sampleAnswer: "Ir. Soekarno",
      hint: "Nama panggilan akrabnya Bung Karno.",
    },
    {
      prompt: "Apa nama satuan internasional (SI) untuk gaya dalam Fisika?",
      acceptedKeywords: ["newton", "n"],
      sampleAnswer: "Newton",
      hint: "Diambil dari nama ilmuwan penemu hukum gravitasi.",
    },
  ],
  SMA: [
    {
      prompt: "Apa nama hukum termodinamika yang menyatakan energi tidak dapat diciptakan atau dimusnahkan?",
      acceptedKeywords: ["kekekalan energi", "termodinamika 1", "termodinamika i", "pertama"],
      sampleAnswer: "Hukum Termodinamika I (Kekekalan Energi)",
      hint: "Berkaitan dengan kekekalan energi.",
    },
    {
      prompt: "Molekul pembawa informasi genetik berbentuk heliks ganda (double helix) disebut?",
      acceptedKeywords: ["dna", "asam deoksiribonukleat", "deoxyribonucleic acid"],
      sampleAnswer: "DNA (Deoxyribonucleic Acid)",
      hint: "Singkatan 3 huruf.",
    },
    {
      prompt: "Jika f(x) = 3x² + 2x, berapakah turunan pertama f'(x)?",
      acceptedKeywords: ["6x+2", "6x + 2"],
      sampleAnswer: "6x + 2",
      hint: "Gunakan aturan pangkat turunan.",
    },
  ],
};

// ---------------------------------------------------------------------------
// 5. Pilihan Ganda ABCD (SMP & SMA)
// ---------------------------------------------------------------------------
export interface AbcdQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const ABCD_DATA: Record<"SMP" | "SMA", AbcdQuestion[]> = {
  SMP: [
    {
      prompt: "Gas yang paling banyak terkandung di atmosfer Bumi adalah...",
      options: ["Oksigen", "Nitrogen", "Karbon dioksida", "Hidrogen"],
      correctIndex: 1,
      explanation: "Atmosfer Bumi terdiri dari sekitar 78% gas Nitrogen.",
    },
    {
      prompt: "Hasil dari (-8) × 5 + 12 adalah...",
      options: ["-28", "-52", "28", "52"],
      correctIndex: 0,
      explanation: "(-8) × 5 = -40, lalu -40 + 12 = -28.",
    },
    {
      prompt: "Organ tubuh manusia yang berfungsi memompa darah ke seluruh tubuh adalah...",
      options: ["Paru-paru", "Ginjal", "Jantung", "Hati"],
      correctIndex: 2,
      explanation: "Jantung memompa darah melalui pembuluh darah ke seluruh tubuh.",
    },
  ],
  SMA: [
    {
      prompt: "Benda bermassa 4 kg bergerak dengan percepatan 3 m/s². Besar gaya yang bekerja adalah...",
      options: ["7 N", "12 N", "1,33 N", "24 N"],
      correctIndex: 1,
      explanation: "Sesuai Hukum II Newton: F = m × a = 4 × 3 = 12 N.",
    },
    {
      prompt: "Kompleksitas waktu pencarian biner (Binary Search) pada array terurut berukuran n adalah...",
      options: ["O(1)", "O(n)", "O(log n)", "O(n²)"],
      correctIndex: 2,
      explanation: "Binary Search membagi ruang pencarian menjadi dua tiap langkah, sehingga O(log n).",
    },
    {
      prompt: "Nilai dari sin 30° + cos 60° adalah...",
      options: ["0,5", "1", "1,5", "2"],
      correctIndex: 1,
      explanation: "sin 30° = 0,5 dan cos 60° = 0,5, jadi 0,5 + 0,5 = 1.",
    },
  ],
};
