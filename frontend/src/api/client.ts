import type {
  AiTaskDraftResponse,
  AuthResponse,
  CreateTaskPayload,
  RegisterResponse,
  Task,
  TaskPriority,
  TaskStatus,
  UpdateTaskPayload,
  User,
} from '../types';

function resolveApiBaseUrl(): string {
  const raw = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
  if (raw) {
    return raw;
  }
  if (import.meta.env.PROD) {
    throw new Error(
      'Konfigurasi VITE_API_URL belum diset untuk build production.',
    );
  }
  return 'http://localhost:3001/api';
}

const API_BASE_URL = resolveApiBaseUrl();

const TOKEN_STORAGE_KEY = 'taskvault_access_token';
const USER_STORAGE_KEY = 'taskvault_user';

export class ApiError extends Error {
  status: number;
  errorCode?: string;
  constructor(message: string, status: number, errorCode?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getStoredUser(): User | null {
  const raw = localStorage.getItem(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function saveAuthSession(token: string, user: User): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
}

export function clearAuthSession(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
}

interface RequestOptions extends RequestInit {
  requireAuth?: boolean;
}

async function apiRequest<T>(
  endpoint: string,
  options: RequestOptions = {},
): Promise<T> {
  const { requireAuth = false, headers = {}, ...rest } = options;

  const requestHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(headers as Record<string, string>),
  };

  if (requireAuth) {
    const token = getStoredToken();
    if (token) {
      // Melampirkan JWT pada HTTP header Authorization: Bearer <token>
      requestHeaders['Authorization'] = `Bearer ${token}`;
    }
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...rest,
    headers: requestHeaders,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const rawMessage = Array.isArray(data.message)
      ? data.message.join(', ')
      : data.message;

    if (response.status === 429) {
      throw new ApiError(
        rawMessage ||
          'Terlalu banyak permintaan (HTTP 429). Silakan tunggu 1 menit.',
        429,
        typeof data.error === 'string' ? data.error : undefined,
      );
    }

    throw new ApiError(
      rawMessage || `Permintaan gagal dengan status HTTP ${response.status}`,
      response.status,
      typeof data.error === 'string' ? data.error : undefined,
    );
  }

  return data as T;
}

export const authApi = {
  register(payload: { name: string; email: string; password: string }) {
    return apiRequest<RegisterResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getProfile() {
    return apiRequest<User>('/auth/profile', {
      method: 'GET',
      requireAuth: true,
    });
  },
};

export const tasksApi = {
  list(filters?: {
    status?: TaskStatus | '';
    priority?: TaskPriority | '';
    search?: string;
  }) {
    const params = new URLSearchParams();
    if (filters?.status) params.set('status', filters.status);
    if (filters?.priority) params.set('priority', filters.priority);
    if (filters?.search?.trim()) params.set('search', filters.search.trim());

    const query = params.toString();
    return apiRequest<Task[]>(`/tasks${query ? `?${query}` : ''}`, {
      method: 'GET',
      requireAuth: true,
    });
  },

  create(payload: CreateTaskPayload) {
    return apiRequest<Task>('/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
      requireAuth: true,
    });
  },

  update(id: string, payload: UpdateTaskPayload) {
    return apiRequest<Task>(`/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
      requireAuth: true,
    });
  },

  remove(id: string) {
    return apiRequest<{ message: string; id: string }>(`/tasks/${id}`, {
      method: 'DELETE',
      requireAuth: true,
    });
  },
};

// Endpoint AI dipanggil lewat backend (tidak ada API key Gemini di kode frontend)
export const aiApi = {
  generateTaskDraft(prompt: string) {
    return apiRequest<AiTaskDraftResponse>('/ai/task-draft', {
      method: 'POST',
      body: JSON.stringify({ prompt }),
      requireAuth: true,
    });
  },
};
