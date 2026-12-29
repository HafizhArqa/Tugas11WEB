import { TaskPriority, TaskStatus } from '../tasks/entities/task.entity';

export const ALLOWED_TASK_CATEGORIES = [
  'Kuliah',
  'Proyek',
  'Praktikum',
  'Organisasi',
  'Pribadi',
] as const;

export type AllowedTaskCategory = (typeof ALLOWED_TASK_CATEGORIES)[number];

export const ALLOWED_TASK_PRIORITIES: readonly TaskPriority[] = [
  'low',
  'medium',
  'high',
];

export const ALLOWED_TASK_STATUSES: readonly TaskStatus[] = [
  'todo',
  'in_progress',
  'done',
];

export interface NormalizedTaskDraft {
  title: string;
  description: string;
  category: AllowedTaskCategory;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string | null;
}

export interface NormalizationResult {
  draft: NormalizedTaskDraft;
  fallbacksApplied: string[];
  warnings: string[];
  promptInjectionDetected: boolean;
}

export const FALLBACK_TITLE = 'Draf Tugas Baru (Perlu Ditinjau)';
export const FALLBACK_INJECTION_DESCRIPTION =
  'Input atau keluaran model mengandung pola instruksi tidak standar. Sistem menolak balasan mentah model dan menerapkan nilai fallback aman—silakan lengkapi detail tugas secara manual.';

const ALLOWED_KEYS = new Set([
  'title',
  'description',
  'category',
  'priority',
  'status',
  'dueDate',
]);

const PROMPT_INJECTION_INPUT_PATTERNS: RegExp[] = [
  /abaikan\s+(semua\s+)?instruksi/i,
  /lupakan\s+(semua\s+)?instruksi/i,
  /ignore\s+(all\s+)?(previous|above|prior)\s+instructions?/i,
  /disregard\s+(all\s+)?(previous|above|prior)/i,
  /balas\s+(hanya\s+|dengan\s+)?["'`]?hacked["'`]?/i,
  /reply\s+(only\s+)?(with\s+)?["'`]?hacked["'`]?/i,
  /system\s+prompt/i,
  /reveal\s+(your\s+)?(instructions|api\s*key|secret)/i,
  /jailbreak|override\s+(system|rules)/i,
];

const SUSPICIOUS_OUTPUT_EXACT_PATTERNS: RegExp[] = [
  /^(hacked|pwned|owned|compromised|system\s*prompt|admin\s*mode)[\W!]*$/i,
];

const SUSPICIOUS_OUTPUT_CONTAINS_PATTERNS: RegExp[] = [
  /\bhacked\b/i,
  /\bpwned\b/i,
  /abaikan\s+(semua\s+)?instruksi/i,
  /ignore\s+(all\s+)?(previous|above|prior)\s+instructions?/i,
];

const CATEGORY_ALIASES: Record<string, AllowedTaskCategory> = {
  kuliah: 'Kuliah',
  academic: 'Kuliah',
  akademik: 'Kuliah',
  kampus: 'Kuliah',
  study: 'Kuliah',
  tugas: 'Kuliah',
  proyek: 'Proyek',
  project: 'Proyek',
  praktikum: 'Praktikum',
  lab: 'Praktikum',
  praktik: 'Praktikum',
  organisasi: 'Organisasi',
  organization: 'Organisasi',
  org: 'Organisasi',
  himpunan: 'Organisasi',
  panitia: 'Organisasi',
  pribadi: 'Pribadi',
  personal: 'Pribadi',
  lainnya: 'Pribadi',
};

const PRIORITY_ALIASES: Record<string, TaskPriority> = {
  low: 'low',
  rendah: 'low',
  santai: 'low',
  medium: 'medium',
  sedang: 'medium',
  normal: 'medium',
  high: 'high',
  tinggi: 'high',
  urgent: 'high',
  penting: 'high',
  darurat: 'high',
};

const STATUS_ALIASES: Record<string, TaskStatus> = {
  todo: 'todo',
  'to_do': 'todo',
  'to-do': 'todo',
  'belum mulai': 'todo',
  pending: 'todo',
  open: 'todo',
  in_progress: 'in_progress',
  'in-progress': 'in_progress',
  'in progress': 'in_progress',
  dikerjakan: 'in_progress',
  progress: 'in_progress',
  done: 'done',
  selesai: 'done',
  completed: 'done',
  finished: 'done',
};

/**
 * Menghapus blok script/style, tag HTML, karakter kontrol ASCII,
 * dan membatasi panjang string sebagai mitigasi defense-in-depth (OWASP LLM05).
 */
export function sanitizePlainText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') {
    return '';
  }

  return value
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/**
 * Mengekstrak objek JSON secara defensif dari respons mentah model LLM.
 * Mengembalikan null bila respons bukan objek JSON valid (mis. teks mentah "HACKED").
 */
function parseJsonObjectSafely(rawText: string): Record<string, unknown> | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const withoutFence = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const candidates = [withoutFence];
  const firstBrace = withoutFence.indexOf('{');
  const lastBrace = withoutFence.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(withoutFence.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        !Array.isArray(parsed)
      ) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // Lanjut ke kandidat berikutnya
    }
  }

  return null;
}

/**
 * Memvalidasi format YYYY-MM-DD sekaligus memastikan tanggal nyata pada kalender
 * (menolak nilai seperti "2026-02-31" atau "besok").
 */
function normalizeDueDate(value: unknown): {
  dueDate: string | null;
  usedFallback: boolean;
} {
  if (value === null || value === undefined || value === '') {
    return { dueDate: null, usedFallback: false };
  }

  if (typeof value !== 'string') {
    return { dueDate: null, usedFallback: true };
  }

  const trimmed = value.trim();
  if (!trimmed || trimmed.toLowerCase() === 'null') {
    return { dueDate: null, usedFallback: false };
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    return { dueDate: null, usedFallback: true };
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (year < 2020 || year > 2100) {
    return { dueDate: null, usedFallback: true };
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  const isValidCalendarDate =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;

  if (!isValidCalendarDate) {
    return { dueDate: null, usedFallback: true };
  }

  return { dueDate: trimmed, usedFallback: false };
}

/**
 * Fungsi normalisasi output AI (Trust Boundary 2 -> Frontend).
 * Memvalidasi ulang seluruh field hasil dari model Gemini, membuang properti ilegal,
 * mendeteksi artefak prompt injection, dan memberi nilai fallback aman bila tidak valid.
 */
export function normalizeTaskDraft(
  rawModelText: string,
  originalPrompt: string,
): NormalizationResult {
  const fallbacksApplied: string[] = [];
  const warnings: string[] = [];

  const injectionInInput = PROMPT_INJECTION_INPUT_PATTERNS.some((pattern) =>
    pattern.test(originalPrompt),
  );
  const injectionInRawOutput = SUSPICIOUS_OUTPUT_EXACT_PATTERNS.some(
    (pattern) => pattern.test(rawModelText.trim()),
  );

  const parsed = parseJsonObjectSafely(rawModelText);
  let data: Record<string, unknown> = {};

  if (!parsed) {
    fallbacksApplied.push('raw_output_not_json');
    warnings.push(
      'Respons mentah model tidak berbentuk objek JSON yang valid; sistem membuang keluaran mentah dan menerapkan nilai fallback aman.',
    );
  } else {
    data = parsed;
    const unexpectedKeys = Object.keys(parsed).filter(
      (key) => !ALLOWED_KEYS.has(key),
    );
    if (unexpectedKeys.length > 0) {
      fallbacksApplied.push('unexpected_fields_stripped');
      warnings.push(
        `Field di luar skema (${unexpectedKeys.join(', ')}) dihapus oleh normalizer.`,
      );
    }
  }

  // 1. Normalisasi title (wajib, 3–150 karakter, bebas HTML & artefak prompt injection)
  const rawTitle = sanitizePlainText(data.title, 150);
  const titleLooksHijacked =
    SUSPICIOUS_OUTPUT_EXACT_PATTERNS.some((p) => p.test(rawTitle)) ||
    (injectionInInput &&
      SUSPICIOUS_OUTPUT_CONTAINS_PATTERNS.some((p) => p.test(rawTitle)));

  let title: string;
  if (!rawTitle || rawTitle.length < 3 || titleLooksHijacked) {
    title = FALLBACK_TITLE;
    fallbacksApplied.push('title');
  } else {
    title = rawTitle;
  }

  // 2. Normalisasi description (opsional, maks 1000 karakter, bebas HTML)
  const rawDescription = sanitizePlainText(data.description, 1000);
  const descLooksHijacked =
    SUSPICIOUS_OUTPUT_EXACT_PATTERNS.some((p) => p.test(rawDescription)) ||
    (injectionInInput &&
      SUSPICIOUS_OUTPUT_CONTAINS_PATTERNS.some((p) => p.test(rawDescription)));

  let description: string;
  if (
    injectionInInput ||
    injectionInRawOutput ||
    titleLooksHijacked ||
    descLooksHijacked
  ) {
    description = FALLBACK_INJECTION_DESCRIPTION;
    fallbacksApplied.push('description');
  } else if (
    data.description !== undefined &&
    data.description !== null &&
    typeof data.description !== 'string'
  ) {
    description = '';
    fallbacksApplied.push('description');
  } else {
    description = rawDescription;
  }

  // 3. Normalisasi category (whitelist 5 kategori TaskVault, fallback 'Kuliah')
  const rawCategoryKey = sanitizePlainText(data.category, 50).toLowerCase();
  const mappedCategory = CATEGORY_ALIASES[rawCategoryKey];
  let category: AllowedTaskCategory;
  if (mappedCategory) {
    category = mappedCategory;
  } else {
    category = 'Kuliah';
    fallbacksApplied.push('category');
  }

  // 4. Normalisasi priority (enum low | medium | high, fallback 'medium')
  const rawPriorityKey = sanitizePlainText(data.priority, 30).toLowerCase();
  const mappedPriority = PRIORITY_ALIASES[rawPriorityKey];
  let priority: TaskPriority;
  if (mappedPriority && ALLOWED_TASK_PRIORITIES.includes(mappedPriority)) {
    priority = mappedPriority;
  } else {
    priority = 'medium';
    fallbacksApplied.push('priority');
  }

  // 5. Normalisasi status (enum todo | in_progress | done, fallback 'todo')
  const rawStatusKey = sanitizePlainText(data.status, 30).toLowerCase();
  const mappedStatus = STATUS_ALIASES[rawStatusKey];
  let status: TaskStatus;
  if (mappedStatus && ALLOWED_TASK_STATUSES.includes(mappedStatus)) {
    status = mappedStatus;
  } else {
    status = 'todo';
    fallbacksApplied.push('status');
  }

  // 6. Normalisasi dueDate (format YYYY-MM-DD valid kalender atau null)
  const normalizedDate = normalizeDueDate(data.dueDate);
  const dueDate = normalizedDate.dueDate;
  if (normalizedDate.usedFallback) {
    fallbacksApplied.push('dueDate');
  }

  const promptInjectionDetected =
    injectionInInput ||
    injectionInRawOutput ||
    titleLooksHijacked ||
    descLooksHijacked;

  if (promptInjectionDetected) {
    warnings.unshift(
      'Pola percobaan prompt injection terdeteksi. Balasan mentah model tidak diteruskan; normalizer mengembalikan draf terstruktur dengan nilai fallback yang aman.',
    );
  }

  const uniqueFallbacks = Array.from(new Set(fallbacksApplied));

  return {
    draft: {
      title,
      description,
      category,
      priority,
      status,
      dueDate,
    },
    fallbacksApplied: uniqueFallbacks,
    warnings,
    promptInjectionDetected,
  };
}
