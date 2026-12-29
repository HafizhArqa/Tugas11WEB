import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, tasksApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type {
  AiTaskDraftResponse,
  CreateTaskPayload,
  Task,
  TaskPriority,
  TaskStatus,
} from '../types';
import { AiDraftPanel } from './AiDraftPanel';
import { Navbar } from './Navbar';
import { TaskModal, type PendingAiDraft } from './TaskModal';

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: 'Rendah',
  medium: 'Sedang',
  high: 'Tinggi',
};

const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'Belum Mulai',
  in_progress: 'Dikerjakan',
  done: 'Selesai',
};

export function Dashboard() {
  const { user, logout } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | ''>('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [pendingAiDraft, setPendingAiDraft] = useState<PendingAiDraft | null>(
    null,
  );

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((current) => (current === msg ? null : current));
    }, 3200);
  };

  const fetchTasks = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await tasksApi.list({
        status: statusFilter,
        priority: priorityFilter,
        search,
      });
      setTasks(data);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        logout();
        return;
      }
      setError(
        err instanceof Error ? err.message : 'Gagal memuat daftar tugas.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, priorityFilter, search, logout]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchTasks();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [fetchTasks]);

  const stats = useMemo(() => {
    return {
      total: tasks.length,
      todo: tasks.filter((t) => t.status === 'todo').length,
      inProgress: tasks.filter((t) => t.status === 'in_progress').length,
      done: tasks.filter((t) => t.status === 'done').length,
    };
  }, [tasks]);

  const handleOpenCreate = () => {
    setEditingTask(null);
    setPendingAiDraft(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (task: Task) => {
    setPendingAiDraft(null);
    setEditingTask(task);
    setIsModalOpen(true);
  };

  const handleAiDraftReady = (response: AiTaskDraftResponse) => {
    // Prinsip Human-in-the-Loop: buka modal draf agar user memeriksa & mengonfirmasi dulu
    setEditingTask(null);
    setPendingAiDraft({
      draft: response.draft,
      meta: response.meta,
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setPendingAiDraft(null);
  };

  const handleSaveTask = async (payload: CreateTaskPayload) => {
    if (editingTask) {
      const updated = await tasksApi.update(editingTask.id, payload);
      setTasks((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      showToast('Tugas berhasil diperbarui.');
    } else {
      const wasAiDraft = Boolean(pendingAiDraft);
      const created = await tasksApi.create(payload);
      setTasks((prev) => [created, ...prev]);
      setPendingAiDraft(null);
      showToast(
        wasAiDraft
          ? 'Draf tugas dari AI berhasil dikonfirmasi dan disimpan ke database.'
          : 'Tugas baru berhasil ditambahkan.',
      );
    }
  };

  const handleQuickStatusChange = async (task: Task, nextStatus: TaskStatus) => {
    try {
      const updated = await tasksApi.update(task.id, { status: nextStatus });
      setTasks((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      showToast(`Status diubah menjadi "${STATUS_LABELS[nextStatus]}".`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        logout();
        return;
      }
      setError(
        err instanceof Error ? err.message : 'Gagal mengubah status tugas.',
      );
    }
  };

  const handleDeleteTask = async (task: Task) => {
    const confirmed = window.confirm(
      `Hapus tugas "${task.title}"? Tindakan ini tidak dapat dibatalkan.`,
    );
    if (!confirmed) return;

    try {
      await tasksApi.remove(task.id);
      setTasks((prev) => prev.filter((item) => item.id !== task.id));
      showToast('Tugas berhasil dihapus.');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        logout();
        return;
      }
      setError(err instanceof Error ? err.message : 'Gagal menghapus tugas.');
    }
  };

  return (
    <div className="app-shell">
      <Navbar />

      <main className="container">
        <section className="hero-row">
          <div>
            <div className="forge-eyebrow">
              <span className="forge-dot" aria-hidden="true" />
              THE FORGE WORKSPACE · TASKVAULT
            </div>
            <h1>Halo, {user?.name}</h1>
            <p className="hero-subtitle">
              Tempa dan kelola daftar tugas kuliah serta proyek pribadi Anda
              dengan proteksi JWT dan Asisten Draf Gemini AI.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleOpenCreate}
          >
            + Tambah Tugas
          </button>
        </section>

        <section className="stats-grid" aria-label="Ringkasan tugas">
          <div className="stat-card">
            <span className="stat-label">Total Tugas</span>
            <strong className="stat-value">{stats.total}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Belum Mulai</span>
            <strong className="stat-value stat-slate">{stats.todo}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Sedang Dikerjakan</span>
            <strong className="stat-value stat-indigo">
              {stats.inProgress}
            </strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Selesai</span>
            <strong className="stat-value stat-emerald">{stats.done}</strong>
          </div>
        </section>

        <AiDraftPanel
          onDraftReady={handleAiDraftReady}
          onOpenManual={handleOpenCreate}
          onUnauthorized={logout}
        />

        <section className="toolbar">
          <input
            type="search"
            className="search-input"
            placeholder="Cari judul, deskripsi, atau kategori tugas..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Cari tugas"
          />

          <div className="filter-group">
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as TaskStatus | '')
              }
              aria-label="Filter status"
            >
              <option value="">Semua Status</option>
              <option value="todo">Belum Mulai</option>
              <option value="in_progress">Dikerjakan</option>
              <option value="done">Selesai</option>
            </select>

            <select
              value={priorityFilter}
              onChange={(e) =>
                setPriorityFilter(e.target.value as TaskPriority | '')
              }
              aria-label="Filter prioritas"
            >
              <option value="">Semua Prioritas</option>
              <option value="high">Prioritas Tinggi</option>
              <option value="medium">Prioritas Sedang</option>
              <option value="low">Prioritas Rendah</option>
            </select>
          </div>
        </section>

        {toast && (
          <div className="alert alert-success" role="status">
            {toast}
          </div>
        )}

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="empty-state">
            <div className="spinner" />
            <p>Memuat tugas dari server...</p>
          </div>
        ) : tasks.length === 0 ? (
          <div className="empty-state">
            <h3>Belum ada tugas</h3>
            <p>
              Mulai tambahkan tugas pertama Anda untuk melihat operasi CRUD
              berjalan dengan proteksi JWT Bearer.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleOpenCreate}
            >
              + Buat Tugas Pertama
            </button>
          </div>
        ) : (
          <section className="task-grid" aria-label="Daftar tugas">
            {tasks.map((task) => (
              <article
                key={task.id}
                className={`task-card ${task.status === 'done' ? 'task-done' : ''}`}
              >
                <div className="task-card-top">
                  <div className="pill-row">
                    <span className="pill pill-category">{task.category}</span>
                    <span className={`pill pill-priority-${task.priority}`}>
                      {PRIORITY_LABELS[task.priority]}
                    </span>
                  </div>
                  {task.dueDate && (
                    <span className="due-badge">
                      Deadline: {task.dueDate.slice(0, 10)}
                    </span>
                  )}
                </div>

                {/* React JSX otomatis melakukan escaping HTML sehingga memitigasi XSS */}
                <h3 className="task-title">{task.title}</h3>
                {task.description && (
                  <p className="task-desc">{task.description}</p>
                )}

                <div className="task-card-footer">
                  <select
                    className={`status-select status-${task.status}`}
                    value={task.status}
                    onChange={(e) =>
                      handleQuickStatusChange(
                        task,
                        e.target.value as TaskStatus,
                      )
                    }
                    aria-label={`Ubah status ${task.title}`}
                  >
                    <option value="todo">Belum Mulai</option>
                    <option value="in_progress">Dikerjakan</option>
                    <option value="done">Selesai</option>
                  </select>

                  <div className="card-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => handleOpenEdit(task)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-sm"
                      onClick={() => handleDeleteTask(task)}
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </section>
        )}
      </main>

      <TaskModal
        isOpen={isModalOpen}
        editingTask={editingTask}
        aiDraft={pendingAiDraft}
        onClose={handleCloseModal}
        onSubmit={handleSaveTask}
      />
    </div>
  );
}
