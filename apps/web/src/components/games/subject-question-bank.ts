export type SubjectId =
  | "matematika"
  | "bahasa_indonesia"
  | "ipa"
  | "ips"
  | "fisika"
  | "geografi";

export interface SubjectMeta {
  id: SubjectId;
  label: string;
  emoji: string;
}

export const SUBJECTS_BY_LEVEL: Record<"SMP" | "SMA", SubjectMeta[]> = {
  SMP: [
    { id: "matematika", label: "Matematika", emoji: "📐" },
    { id: "bahasa_indonesia", label: "Bahasa Indonesia", emoji: "📖" },
    { id: "ipa", label: "IPA", emoji: "🔬" },
    { id: "ips", label: "IPS", emoji: "🌏" },
  ],
  SMA: [
    { id: "matematika", label: "Matematika", emoji: "📐" },
    { id: "bahasa_indonesia", label: "Bahasa Indonesia", emoji: "📖" },
    { id: "ipa", label: "IPA", emoji: "🧬" },
    { id: "ips", label: "IPS", emoji: "📊" },
    { id: "fisika", label: "Fisika", emoji: "⚡" },
    { id: "geografi", label: "Geografi", emoji: "🗺️" },
  ],
};

export const QUESTION_COUNT_OPTIONS = [
  5, 10, 15, 25, 30, 45, 50, 75, 85, 90, 100,
] as const;

export interface GeneratedAbcdQuestion {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface GeneratedEssayQuestion {
  id: string;
  question: string;
  acceptedKeywords: string[];
  sampleAnswer: string;
  explanation: string;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeNumericOptions(answer: number, unit = ""): {
  options: [string, string, string, string];
  correctIndex: number;
} {
  const candidates = new Set<number>([answer]);
  const deltas = [-6, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 8, 10, -10];
  for (const d of shuffle(deltas)) {
    if (candidates.size >= 4) break;
    const next = answer + d;
    if (next >= 0 || answer < 0) candidates.add(next);
  }
  while (candidates.size < 4) {
    candidates.add(answer + candidates.size * 7);
  }
  const list = shuffle([...candidates]).slice(0, 4);
  if (!list.includes(answer)) list[0] = answer;
  const formatted = list.map((n) => (unit ? `${n} ${unit}` : String(n))) as [
    string,
    string,
    string,
    string,
  ];
  return {
    options: formatted,
    correctIndex: list.indexOf(answer),
  };
}

// ---------------------------------------------------------------------------
// Dynamic generators for Matematika & Fisika (can generate 100+ unique items)
// ---------------------------------------------------------------------------
function generateMathItem(level: "SMP" | "SMA", idx: number): {
  q: string;
  ans: number;
  unit?: string;
  exp: string;
} {
  const mode = idx % 5;
  if (level === "SMP") {
    if (mode === 0) {
      const a = 2 + (idx % 7);
      const x = 3 + ((idx * 3) % 12);
      const b = 4 + ((idx * 5) % 15);
      const c = a * x + b;
      return {
        q: `Jika ${a}x + ${b} = ${c}, berapakah nilai x?`,
        ans: x,
        exp: `${a}x = ${c} − ${b} = ${c - b}, sehingga x = ${c - b} / ${a} = ${x}.`,
      };
    }
    if (mode === 1) {
      const p = 6 + (idx % 14);
      const l = 4 + ((idx * 2) % 11);
      return {
        q: `Sebuah persegi panjang memiliki panjang ${p} cm dan lebar ${l} cm. Berapakah luasnya (dalam cm²)?`,
        ans: p * l,
        unit: "cm²",
        exp: `Luas persegi panjang = p × l = ${p} × ${l} = ${p * l} cm².`,
      };
    }
    if (mode === 2) {
      const a = 5 + (idx % 12);
      const b = 3 + ((idx * 3) % 10);
      const c = 2 + (idx % 6);
      return {
        q: `Hitung hasil dari (${a} × ${b}) + ${c * 4} = ...`,
        ans: a * b + c * 4,
        exp: `${a} × ${b} = ${a * b}, lalu ditambah ${c * 4} = ${a * b + c * 4}.`,
      };
    }
    if (mode === 3) {
      const alas = 4 + ((idx * 2) % 16);
      const tinggi = 6 + ((idx * 2) % 14);
      return {
        q: `Luas segitiga dengan alas ${alas} cm dan tinggi ${tinggi} cm adalah ... (cm²)`,
        ans: (alas * tinggi) / 2,
        unit: "cm²",
        exp: `Luas segitiga = ½ × ${alas} × ${tinggi} = ${(alas * tinggi) / 2} cm².`,
      };
    }
    const r = 3 + (idx % 9);
    return {
      q: `Berapakah keliling persegi yang panjang sisinya ${r} cm?`,
      ans: 4 * r,
      unit: "cm",
      exp: `Keliling persegi = 4 × sisi = 4 × ${r} = ${4 * r} cm.`,
    };
  }

  // SMA Matematika
  if (mode === 0) {
    const a = 2 + (idx % 6);
    const b = 3 + ((idx * 2) % 7);
    const x = 2 + (idx % 5);
    // f(x) = a*x^2 + b*x -> f'(x) = 2ax + b
    const deriv = 2 * a * x + b;
    return {
      q: `Diketahui f(x) = ${a}x² + ${b}x. Nilai turunan pertama f'(${x}) adalah ...`,
      ans: deriv,
      exp: `f'(x) = ${2 * a}x + ${b}, maka f'(${x}) = ${2 * a}(${x}) + ${b} = ${deriv}.`,
    };
  }
  if (mode === 1) {
    const a = 2 + (idx % 8);
    const b = 2 + ((idx * 3) % 6);
    const n = 5 + (idx % 8);
    const un = a + (n - 1) * b;
    return {
      q: `Barisan aritmetika memiliki suku pertama a = ${a} dan beda b = ${b}. Suku ke-${n} (U${n}) adalah ...`,
      ans: un,
      exp: `U${n} = a + (n−1)b = ${a} + ${n - 1}×${b} = ${un}.`,
    };
  }
  if (mode === 2) {
    const a = 2 + (idx % 5);
    const d = 3 + ((idx * 2) % 5);
    const b = 1 + (idx % 4);
    const c = 1 + ((idx * 3) % 4);
    const det = a * d - b * c;
    return {
      q: `Determinan matriks [[${a}, ${b}], [${c}, ${d}]] adalah ...`,
      ans: det,
      exp: `det = (${a}×${d}) − (${b}×${c}) = ${a * d} − ${b * c} = ${det}.`,
    };
  }
  if (mode === 3) {
    const base = 2 + (idx % 3);
    const exp = 2 + (idx % 4);
    const val = Math.pow(base, exp);
    return {
      q: `Nilai dari ^${base}log(${val}) adalah ...`,
      ans: exp,
      exp: `Karena ${base}^${exp} = ${val}, maka ^${base}log(${val}) = ${exp}.`,
    };
  }
  const x = 1 + (idx % 7);
  const k = 2 + (idx % 5);
  return {
    q: `Nilai limit lim (x→${x}) dari (${k}x + ${x}) adalah ...`,
    ans: k * x + x,
    exp: `Substitusi langsung x = ${x}: ${k}(${x}) + ${x} = ${k * x + x}.`,
  };
}

function generatePhysicsItem(idx: number): {
  q: string;
  ans: number;
  unit: string;
  exp: string;
} {
  const mode = idx % 5;
  if (mode === 0) {
    const m = 2 + (idx % 12);
    const a = 2 + ((idx * 3) % 8);
    return {
      q: `Sebuah benda bermassa ${m} kg mengalami percepatan ${a} m/s². Berapakah gaya total yang bekerja (Newton)?`,
      ans: m * a,
      unit: "N",
      exp: `Hukum II Newton: F = m × a = ${m} × ${a} = ${m * a} N.`,
    };
  }
  if (mode === 1) {
    const i = 2 + (idx % 9);
    const r = 3 + ((idx * 2) % 12);
    return {
      q: `Hambatan ${r} Ω dialiri arus listrik ${i} A. Berapakah tegangan listriknya (Volt)?`,
      ans: i * r,
      unit: "V",
      exp: `Hukum Ohm: V = I × R = ${i} × ${r} = ${i * r} V.`,
    };
  }
  if (mode === 2) {
    const m = 2 + ((idx * 2) % 10);
    const v = 2 + (idx % 9);
    const ek = (m * v * v) / 2;
    return {
      q: `Benda bermassa ${m} kg bergerak dengan kecepatan ${v} m/s. Energi kinetiknya adalah ... (Joule)`,
      ans: ek,
      unit: "J",
      exp: `Ek = ½ × m × v² = ½ × ${m} × ${v}² = ${ek} J.`,
    };
  }
  if (mode === 3) {
    const v = 5 + (idx % 15);
    const t = 2 + ((idx * 2) % 10);
    return {
      q: `Mobil bergerak GLB dengan kecepatan tetap ${v} m/s selama ${t} detik. Jarak tempuhnya adalah ... (meter)`,
      ans: v * t,
      unit: "m",
      exp: `s = v × t = ${v} × ${t} = ${v * t} m.`,
    };
  }
  const m = 1 + (idx % 10);
  const h = 2 + ((idx * 3) % 12);
  return {
    q: `Benda bermassa ${m} kg berada di ketinggian ${h} m (g = 10 m/s²). Energi potensialnya adalah ... (Joule)`,
    ans: m * 10 * h,
    unit: "J",
    exp: `Ep = m × g × h = ${m} × 10 × ${h} = ${m * 10 * h} J.`,
  };
}

// ---------------------------------------------------------------------------
// Curated pools for Bahasa Indonesia, IPA, IPS, Geografi (SMP & SMA)
// ---------------------------------------------------------------------------
interface CuratedSeed {
  q: string;
  options: [string, string, string, string];
  correctIndex: number;
  keywords: string[];
  sampleAnswer: string;
  exp: string;
}

const CURATED_POOLS: Record<string, CuratedSeed[]> = {
  SMP_bahasa_indonesia: [
    {
      q: "Kalimat utama yang menjadi inti pembahasan dalam sebuah paragraf disebut?",
      options: ["Gagasan pokok", "Kalimat sumbang", "Konjungsi", "Majas"],
      correctIndex: 0,
      keywords: ["gagasan pokok", "ide pokok", "kalimat utama"],
      sampleAnswer: "Gagasan pokok",
      exp: "Gagasan pokok (ide pokok) adalah inti masalah yang dibahas dalam suatu paragraf.",
    },
    {
      q: "Majas yang memberikan sifat-sifat manusia kepada benda mati disebut majas?",
      options: ["Metafora", "Personifikasi", "Hiperbola", "Litotes"],
      correctIndex: 1,
      keywords: ["personifikasi"],
      sampleAnswer: "Personifikasi",
      exp: "Personifikasi mengumpamakan benda mati seolah-olah hidup seperti manusia.",
    },
    {
      q: "Bagian struktur teks berita yang memuat inti 5W+1H di awal paragraf disebut?",
      options: ["Judul", "Teras berita (Lead)", "Ekor berita", "Koda"],
      correctIndex: 1,
      keywords: ["teras", "lead"],
      sampleAnswer: "Teras berita (Lead)",
      exp: "Teras berita (lead) menyajikan ringkasan unsur penting berita di bagian awal.",
    },
    {
      q: "Kata hubung seperti 'tetapi', 'sedangkan', dan 'melainkan' termasuk konjungsi?",
      options: ["Pertentangan", "Sebab-akibat", "Tujuan", "Urutan waktu"],
      correctIndex: 0,
      keywords: ["pertentangan"],
      sampleAnswer: "Konjungsi pertentangan",
      exp: "Konjungsi pertentangan menghubungkan dua gagasan yang saling berlawanan.",
    },
    {
      q: "Teks yang berisi langkah-langkah sistematis untuk melakukan sesuatu disebut teks?",
      options: ["Narasi", "Deskripsi", "Prosedur", "Eksplanasi"],
      correctIndex: 2,
      keywords: ["prosedur"],
      sampleAnswer: "Teks prosedur",
      exp: "Teks prosedur menjelaskan tahapan/langkah untuk mencapai tujuan tertentu.",
    },
    {
      q: "Persamaan bunyi pada akhir baris puisi disebut?",
      options: ["Diksi", "Rima", "Amanat", "Alur"],
      correctIndex: 1,
      keywords: ["rima"],
      sampleAnswer: "Rima",
      exp: "Rima adalah pengulangan bunyi berselang di dalam atau di akhir larik puisi.",
    },
    {
      q: "Pesan moral yang ingin disampaikan pengarang dalam cerita fiksi disebut?",
      options: ["Tema", "Latar", "Amanat", "Sudut pandang"],
      correctIndex: 2,
      keywords: ["amanat"],
      sampleAnswer: "Amanat",
      exp: "Amanat adalah pesan atau nilai kebaikan yang hendak disampaikan penulis.",
    },
    {
      q: "Sinonim dari kata 'efektif' yang paling tepat adalah?",
      options: ["Mangkus", "Boros", "Lambat", "Rumit"],
      correctIndex: 0,
      keywords: ["mangkus", "berhasil guna", "tepat guna"],
      sampleAnswer: "Mangkus / berhasil guna",
      exp: "Dalam KBBI, padanan baku kata efektif adalah mangkus atau berhasil guna.",
    },
  ],
  SMP_ipa: [
    {
      q: "Organel sel yang berfungsi sebagai tempat respirasi sel dan penghasil energi (ATP) adalah?",
      options: ["Ribosom", "Mitokondria", "Vakuola", "Lisosom"],
      correctIndex: 1,
      keywords: ["mitokondria"],
      sampleAnswer: "Mitokondria",
      exp: "Mitokondria dikenal sebagai 'powerhouse of the cell' karena menghasilkan ATP.",
    },
    {
      q: "Perubahan wujud benda dari padat langsung menjadi gas disebut?",
      options: ["Mencair", "Mengembun", "Menyublim", "Mengkristal"],
      correctIndex: 2,
      keywords: ["menyublim", "sublimasi"],
      sampleAnswer: "Menyublim",
      exp: "Contoh menyublim adalah kapur barus yang lama-kelamaan mengecil menjadi gas.",
    },
    {
      q: "Pembuluh darah yang mengalirkan darah keluar dari jantung menuju seluruh tubuh adalah?",
      options: ["Vena", "Arteri (Nadi)", "Kapiler", "Limfa"],
      correctIndex: 1,
      keywords: ["arteri", "nadi"],
      sampleAnswer: "Arteri (pembuluh nadi)",
      exp: "Arteri membawa darah keluar dari jantung menuju organ-organ tubuh.",
    },
    {
      q: "Proses tumbuhan hijau membuat makanannya sendiri dengan bantuan cahaya matahari disebut?",
      options: ["Respirasi", "Transpirasi", "Fotosintesis", "Fermentasi"],
      correctIndex: 2,
      keywords: ["fotosintesis"],
      sampleAnswer: "Fotosintesis",
      exp: "Fotosintesis mengubah CO₂ dan H₂O menjadi glukosa dan O₂ dengan cahaya matahari.",
    },
    {
      q: "Satuan Sistem Internasional (SI) untuk gaya adalah?",
      options: ["Joule", "Watt", "Newton", "Pascal"],
      correctIndex: 2,
      keywords: ["newton"],
      sampleAnswer: "Newton",
      exp: "Satuan SI gaya adalah Newton (N), diambil dari ilmuwan Sir Isaac Newton.",
    },
    {
      q: "Simbiosis antara ikan badut dan anemon laut yang saling menguntungkan disebut simbiosis?",
      options: ["Parasitisme", "Komensalisme", "Mutualisme", "Amensalisme"],
      correctIndex: 2,
      keywords: ["mutualisme"],
      sampleAnswer: "Mutualisme",
      exp: "Simbiosis mutualisme terjadi jika kedua makhluk hidup saling diuntungkan.",
    },
    {
      q: "Lapisan atmosfer bumi yang berfungsi melindungi bumi dari sinar ultraviolet adalah lapisan?",
      options: ["Ozon", "Hidrosfer", "Litosfer", "Biosfer"],
      correctIndex: 0,
      keywords: ["ozon"],
      sampleAnswer: "Lapisan ozon",
      exp: "Lapisan ozon (O₃) di stratosfer menyerap sebagian besar radiasi UV berbahaya.",
    },
    {
      q: "Alat untuk mengukur kuat arus listrik dalam rangkaian adalah?",
      options: ["Voltmeter", "Amperemeter", "Termometer", "Barometer"],
      correctIndex: 1,
      keywords: ["amperemeter", "ammeter"],
      sampleAnswer: "Amperemeter",
      exp: "Amperemeter dipasang seri dalam rangkaian untuk mengukur kuat arus (Ampere).",
    },
  ],
  SMP_ips: [
    {
      q: "Kerajaan Hindu tertua di Indonesia yang terletak di Kalimantan Timur adalah?",
      options: ["Majapahit", "Kutai", "Sriwijaya", "Tarumanegara"],
      correctIndex: 1,
      keywords: ["kutai"],
      sampleAnswer: "Kerajaan Kutai",
      exp: "Kerajaan Kutai berdiri sekitar abad ke-4 M dengan peninggalan Prasasti Yupa.",
    },
    {
      q: "Organisasi kerja sama negara-negara di kawasan Asia Tenggara disebut?",
      options: ["APEC", "ASEAN", "OPEC", "NATO"],
      correctIndex: 1,
      keywords: ["asean"],
      sampleAnswer: "ASEAN",
      exp: "ASEAN didirikan pada 8 Agustus 1967 di Bangkok melalui Deklarasi Bangkok.",
    },
    {
      q: "Garis khayal yang membagi bumi menjadi belahan utara dan selatan adalah garis?",
      options: ["Bujur", "Khatulistiwa (Ekuator)", "Meridian", "Balik Utara"],
      correctIndex: 1,
      keywords: ["khatulistiwa", "ekuator"],
      sampleAnswer: "Garis Khatulistiwa (Ekuator)",
      exp: "Garis khatulistiwa berada di 0° lintang dan melintasi wilayah Indonesia.",
    },
    {
      q: "Kegiatan menyalurkan barang dari produsen ke konsumen disebut?",
      options: ["Produksi", "Konsumsi", "Distribusi", "Investasi"],
      correctIndex: 2,
      keywords: ["distribusi"],
      sampleAnswer: "Distribusi",
      exp: "Distribusi adalah proses penyaluran barang/jasa agar sampai ke tangan konsumen.",
    },
    {
      q: "Peristiwa pengibaran bendera Merah Putih dan pembacaan Proklamasi terjadi pada tanggal?",
      options: ["17 Agustus 1945", "28 Oktober 1928", "10 November 1945", "1 Juni 1945"],
      correctIndex: 0,
      keywords: ["17 agustus 1945", "17 agustus"],
      sampleAnswer: "17 Agustus 1945",
      exp: "Proklamasi Kemerdekaan RI dibacakan Soekarno-Hatta pada 17 Agustus 1945.",
    },
    {
      q: "Perpindahan penduduk dari desa ke kota disebut?",
      options: ["Transmigrasi", "Urbanisasi", "Imigrasi", "Emigrasi"],
      correctIndex: 1,
      keywords: ["urbanisasi"],
      sampleAnswer: "Urbanisasi",
      exp: "Urbanisasi adalah perpindahan penduduk dari wilayah pedesaan menuju perkotaan.",
    },
    {
      q: "Bank sentral di Indonesia yang bertugas menjaga kestabilan nilai rupiah adalah?",
      options: ["BRI", "Bank Mandiri", "Bank Indonesia", "OJK"],
      correctIndex: 2,
      keywords: ["bank indonesia", "bi"],
      sampleAnswer: "Bank Indonesia",
      exp: "Bank Indonesia (BI) adalah bank sentral RI yang mengatur kebijakan moneter.",
    },
  ],
  SMA_bahasa_indonesia: [
    {
      q: "Teks yang bertujuan meyakinkan pembaca dengan argumen logis disertai data dan fakta disebut?",
      options: ["Teks argumentasi", "Teks anekdot", "Teks hikayat", "Teks fabel"],
      correctIndex: 0,
      keywords: ["argumentasi"],
      sampleAnswer: "Teks argumentasi",
      exp: "Teks argumentasi memaparkan pendapat yang didukung bukti, data, dan penalaran logis.",
    },
    {
      q: "Cerita singkat yang lucu namun mengandung sindiran halus terhadap fenomena sosial disebut?",
      options: ["Cerpen", "Anekdot", "Novel", "Biografi"],
      correctIndex: 1,
      keywords: ["anekdot"],
      sampleAnswer: "Teks anekdot",
      exp: "Anekdot menggabungkan humor dengan kritik atau sindiran terhadap layanan publik/sosial.",
    },
    {
      q: "Struktur teks negosiasi yang berisi tawar-menawar antarpihak disebut tahap?",
      options: ["Orientasi", "Penawaran", "Penutup", "Abstrak"],
      correctIndex: 1,
      keywords: ["penawaran"],
      sampleAnswer: "Penawaran",
      exp: "Tahap penawaran adalah inti negosiasi di mana kedua pihak mencari titik temu.",
    },
    {
      q: "Karya ilmiah yang merangkum hasil penelitian secara singkat di awal makalah disebut?",
      options: ["Daftar pustaka", "Abstrak", "Lampiran", "Kata pengantar"],
      correctIndex: 1,
      keywords: ["abstrak"],
      sampleAnswer: "Abstrak",
      exp: "Abstrak memuat ringkasan tujuan, metode, hasil, dan simpulan penelitian.",
    },
    {
      q: "Kalimat yang menggunakan kata kerja aktif berimbuhan me- dan membutuhkan objek disebut kalimat?",
      options: ["Aktif transitif", "Aktif intransitif", "Pasif", "Imperatif"],
      correctIndex: 0,
      keywords: ["aktif transitif", "transitif"],
      sampleAnswer: "Kalimat aktif transitif",
      exp: "Kalimat aktif transitif memerlukan objek untuk melengkapi maknanya.",
    },
    {
      q: "Majas yang menyatakan sesuatu dengan cara merendahkan diri disebut?",
      options: ["Hiperbola", "Litotes", "Ironi", "Paradoks"],
      correctIndex: 1,
      keywords: ["litotes"],
      sampleAnswer: "Litotes",
      exp: "Litotes digunakan untuk merendah, misalnya 'Singgahlah ke gubuk kami'.",
    },
  ],
  SMA_ipa: [
    {
      q: "Molekul pembawa informasi genetik berbentuk heliks ganda di dalam inti sel adalah?",
      options: ["RNA", "DNA", "ATP", "Enzim"],
      correctIndex: 1,
      keywords: ["dna"],
      sampleAnswer: "DNA",
      exp: "DNA (Deoxyribonucleic Acid) menyimpan kode genetik pewarisan sifat makhluk hidup.",
    },
    {
      q: "Pembelahan sel yang menghasilkan 2 sel anak identik dengan induknya (diploid) disebut?",
      options: ["Meiosis", "Mitosis", "Amitosis", "Fragmentasi"],
      correctIndex: 1,
      keywords: ["mitosis"],
      sampleAnswer: "Mitosis",
      exp: "Mitosis terjadi pada sel tubuh (somatis) untuk pertumbuhan dan regenerasi jaringan.",
    },
    {
      q: "Ikatan kimia yang terbentuk akibat pemakaian bersama pasangan elektron antaratom nonlogam disebut?",
      options: ["Ikatan ion", "Ikatan kovalen", "Ikatan logam", "Ikatan hidrogen"],
      correctIndex: 1,
      keywords: ["kovalen"],
      sampleAnswer: "Ikatan kovalen",
      exp: "Ikatan kovalen terjadi saat atom-atom nonlogam berbagi pasangan elektron valensi.",
    },
    {
      q: "Nilai pH larutan yang bersifat netral pada suhu 25°C adalah?",
      options: ["0", "5", "7", "14"],
      correctIndex: 2,
      keywords: ["7", "tujuh"],
      sampleAnswer: "7",
      exp: "Larutan asam memiliki pH < 7, netral pH = 7, dan basa pH > 7.",
    },
    {
      q: "Enzim yang membantu memecah amilum menjadi maltosa di rongga mulut adalah?",
      options: ["Pepsin", "Ptialin (Amilase)", "Lipase", "Tripsin"],
      correctIndex: 1,
      keywords: ["ptialin", "amilase"],
      sampleAnswer: "Ptialin (Amilase)",
      exp: "Enzim ptialin dalam air liur memulai pencernaan kimiawi karbohidrat di mulut.",
    },
    {
      q: "Zat yang mempercepat laju reaksi kimia tanpa ikut habis bereaksi disebut?",
      options: ["Katalisator", "Inhibitor", "Pelarut", "Reduktor"],
      correctIndex: 0,
      keywords: ["katalis", "katalisator"],
      sampleAnswer: "Katalisator",
      exp: "Katalisator menurunkan energi aktivasi sehingga reaksi berlangsung lebih cepat.",
    },
  ],
  SMA_ips: [
    {
      q: "Kenaikan harga barang dan jasa secara umum dan terus-menerus dalam periode tertentu disebut?",
      options: ["Deflasi", "Inflasi", "Resesi", "Devaluasi"],
      correctIndex: 1,
      keywords: ["inflasi"],
      sampleAnswer: "Inflasi",
      exp: "Inflasi menurunkan daya beli uang karena tingkat harga umum naik secara berkelanjutan.",
    },
    {
      q: "Hukum permintaan menyatakan bahwa jika harga suatu barang naik (ceteris paribus), maka jumlah yang diminta akan?",
      options: ["Meningkat", "Menurun", "Tetap", "Tidak menentu"],
      correctIndex: 1,
      keywords: ["menurun", "turun", "berkurang"],
      sampleAnswer: "Menurun",
      exp: "Harga dan jumlah barang yang diminta berbanding terbalik (ceteris paribus).",
    },
    {
      q: "Proses penyesuaian unsur-unsur kebudayaan berbeda sehingga menghasilkan pola kehidupan baru disebut?",
      options: ["Asimilasi", "Konflik", "Kontravensi", "Segregasi"],
      correctIndex: 0,
      keywords: ["asimilasi", "akulturasi"],
      sampleAnswer: "Asimilasi",
      exp: "Asimilasi meleburkan unsur budaya berbeda menjadi kebudayaan baru bersama.",
    },
    {
      q: "Total nilai barang dan jasa akhir yang diproduksi di dalam wilayah suatu negara dalam 1 tahun disebut?",
      options: ["PDB (GDP)", "APBN", "Neraca perdagangan", "Indeks Gini"],
      correctIndex: 0,
      keywords: ["pdb", "gdp", "produk domestik bruto"],
      sampleAnswer: "PDB (Produk Domestik Bruto)",
      exp: "PDB mengukur total output ekonomi yang dihasilkan di dalam batas wilayah suatu negara.",
    },
    {
      q: "Perpindahan status sosial seseorang dari lapisan bawah ke lapisan atas disebut mobilitas sosial?",
      options: ["Horizontal", "Vertikal naik (Social climbing)", "Vertikal turun", "Geografis"],
      correctIndex: 1,
      keywords: ["vertikal naik", "social climbing"],
      sampleAnswer: "Mobilitas vertikal naik (Social climbing)",
      exp: "Social climbing adalah peningkatan kedudukan sosial seseorang/kelompok.",
    },
  ],
  SMA_geografi: [
    {
      q: "Lapisan bumi terluar yang tersusun atas batuan dan lempeng tektonik disebut?",
      options: ["Atmosfer", "Litosfer", "Hidrosfer", "Barisfer"],
      correctIndex: 1,
      keywords: ["litosfer"],
      sampleAnswer: "Litosfer",
      exp: "Litosfer adalah kerak bumi padat yang terpecah menjadi lempeng-lempeng tektonik.",
    },
    {
      q: "Proses pengikisan permukaan bumi oleh tenaga air, angin, atau es disebut?",
      options: ["Sedimentasi", "Erosi", "Vulkanisme", "Seisme"],
      correctIndex: 1,
      keywords: ["erosi"],
      sampleAnswer: "Erosi",
      exp: "Erosi mengikis dan memindahkan material tanah/batuan dari satu tempat ke tempat lain.",
    },
    {
      q: "Garis pada peta yang menghubungkan tempat-tempat dengan ketinggian yang sama disebut garis?",
      options: ["Isobar", "Isoterm", "Kontur", "Isohyet"],
      correctIndex: 2,
      keywords: ["kontur"],
      sampleAnswer: "Garis kontur",
      exp: "Garis kontur pada peta topografi menunjukkan elevasi dan kemiringan lereng.",
    },
    {
      q: "Teknologi pengumpulan data permukaan bumi dari jarak jauh menggunakan satelit atau drone disebut?",
      options: ["Kartografi", "Penginderaan jauh", "Demografi", "Hidrologi"],
      correctIndex: 1,
      keywords: ["penginderaan jauh", "remote sensing"],
      sampleAnswer: "Penginderaan jauh",
      exp: "Penginderaan jauh merekam objek di permukaan bumi tanpa kontak fisik langsung.",
    },
    {
      q: "Siklus perputaran air secara terus-menerus dari bumi ke atmosfer dan kembali ke bumi disebut siklus?",
      options: ["Karbon", "Hidrologi", "Nitrogen", "Batuan"],
      correctIndex: 1,
      keywords: ["hidrologi", "air"],
      sampleAnswer: "Siklus hidrologi",
      exp: "Siklus hidrologi meliputi evaporasi, kondensasi, presipitasi, dan infiltrasi.",
    },
    {
      q: "Lapisan atmosfer tempat terjadinya fenomena cuaca seperti awan, hujan, dan petir adalah?",
      options: ["Troposfer", "Stratosfer", "Mesosfer", "Termosfer"],
      correctIndex: 0,
      keywords: ["troposfer"],
      sampleAnswer: "Troposfer",
      exp: "Troposfer adalah lapisan atmosfer paling bawah tempat berlangsungnya gejala cuaca.",
    },
  ],
};

export function generateAbcdQuestions(
  level: "SMP" | "SMA",
  subject: SubjectId,
  count: number
): GeneratedAbcdQuestion[] {
  const result: GeneratedAbcdQuestion[] = [];

  if (subject === "matematika") {
    for (let i = 0; i < count; i++) {
      const item = generateMathItem(level, i + 1);
      const { options, correctIndex } = makeNumericOptions(item.ans, item.unit);
      result.push({
        id: `${level}-math-abcd-${i}`,
        question: item.q,
        options,
        correctIndex,
        explanation: item.exp,
      });
    }
    return result;
  }

  if (subject === "fisika") {
    for (let i = 0; i < count; i++) {
      const item = generatePhysicsItem(i + 1);
      const { options, correctIndex } = makeNumericOptions(item.ans, item.unit);
      result.push({
        id: `SMA-fisika-abcd-${i}`,
        question: item.q,
        options,
        correctIndex,
        explanation: item.exp,
      });
    }
    return result;
  }

  const key = `${level}_${subject}`;
  const pool = shuffle(CURATED_POOLS[key] || CURATED_POOLS.SMP_ipa);
  for (let i = 0; i < count; i++) {
    const seed = pool[i % pool.length];
    const roundTag = i >= pool.length ? ` (Latihan #${Math.floor(i / pool.length) + 1})` : "";
    result.push({
      id: `${key}-abcd-${i}`,
      question: `${seed.q}${roundTag}`,
      options: seed.options,
      correctIndex: seed.correctIndex,
      explanation: seed.exp,
    });
  }
  return result;
}

export function generateEssayQuestions(
  level: "SMP" | "SMA",
  subject: SubjectId,
  count: number
): GeneratedEssayQuestion[] {
  const result: GeneratedEssayQuestion[] = [];

  if (subject === "matematika") {
    for (let i = 0; i < count; i++) {
      const item = generateMathItem(level, i + 1);
      const ansStr = String(item.ans);
      result.push({
        id: `${level}-math-essay-${i}`,
        question: item.q,
        acceptedKeywords: item.unit ? [ansStr, `${ansStr} ${item.unit}`] : [ansStr],
        sampleAnswer: item.unit ? `${ansStr} ${item.unit}` : ansStr,
        explanation: item.exp,
      });
    }
    return result;
  }

  if (subject === "fisika") {
    for (let i = 0; i < count; i++) {
      const item = generatePhysicsItem(i + 1);
      const ansStr = String(item.ans);
      result.push({
        id: `SMA-fisika-essay-${i}`,
        question: item.q,
        acceptedKeywords: [ansStr, `${ansStr} ${item.unit}`],
        sampleAnswer: `${ansStr} ${item.unit}`,
        explanation: item.exp,
      });
    }
    return result;
  }

  const key = `${level}_${subject}`;
  const pool = shuffle(CURATED_POOLS[key] || CURATED_POOLS.SMP_ipa);
  for (let i = 0; i < count; i++) {
    const seed = pool[i % pool.length];
    const roundTag = i >= pool.length ? ` (Latihan #${Math.floor(i / pool.length) + 1})` : "";
    result.push({
      id: `${key}-essay-${i}`,
      question: `${seed.q}${roundTag}`,
      acceptedKeywords: seed.keywords,
      sampleAnswer: seed.sampleAnswer,
      explanation: seed.exp,
    });
  }
  return result;
}
