import { useEffect, useState, type FormEvent } from 'react';
import type {
  AiTaskDraftMeta,
  CreateTaskPayload,
  Task,
  TaskPriority,
  TaskStatus,
} from '../types';

export interface PendingAiDraft {
  draft: CreateTaskPayload;
  meta: AiTaskDraftMeta;
}

interface TaskModalProps {
  isOpen: boolean;
  editingTask: Task | null;
  aiDraft: PendingAiDraft | null;
  onClose: () => void;
  onSubmit: (payload: CreateTaskPayload) => Promise<void>;
}

const CATEGORIES = ['Kuliah', 'Proyek', 'Praktikum', 'Organisasi', 'Pribadi'];

export function TaskModal({
  isOpen,
  editingTask,
  aiDraft,
  onClose,
  onSubmit,
}: TaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Kuliah');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [dueDate, setDueDate] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isAiDraftMode = !editingTask && Boolean(aiDraft);

  useEffect(() => {
    if (!isOpen) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description || '');
      setCategory(editingTask.category || 'Kuliah');
      setPriority(editingTask.priority);
      setStatus(editingTask.status);
      setDueDate(editingTask.dueDate ? editingTask.dueDate.slice(0, 10) : '');
    } else if (aiDraft) {
      setTitle(aiDraft.draft.title || '');
      setDescription(aiDraft.draft.description || '');
      setCategory(aiDraft.draft.category || 'Kuliah');
      setPriority(aiDraft.draft.priority || 'medium');
      setStatus(aiDraft.draft.status || 'todo');
      setDueDate(aiDraft.draft.dueDate ? aiDraft.draft.dueDate.slice(0, 10) : '');
    } else {
      setTitle('');
      setDescription('');
      setCategory('Kuliah');
      setPriority('medium');
      setStatus('todo');
      setDueDate('');
    }
    setError(null);
  }, [isOpen, editingTask, aiDraft]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        category,
        priority,
        status,
        dueDate: dueDate || null,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menyimpan tugas.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <div className="modal-title-group">
            <h2>
              {editingTask
                ? 'Edit Tugas'
                : isAiDraftMode
                  ? 'Tinjau Draf Tugas AI'
                  : 'Tambah Tugas Baru'}
            </h2>
            {isAiDraftMode && (
              <span className="draft-status-pill">Draf · Belum Tersimpan</span>
            )}
          </div>
          <button
            type="button"
            className="icon-close"
            onClick={onClose}
            aria-label="Tutup modal"
          >
            ×
          </button>
        </div>

        {isAiDraftMode && aiDraft && (
          <div className="hitl-banner" role="status">
            <strong>Human-in-the-Loop ({aiDraft.meta.provider} · {aiDraft.meta.model}):</strong>{' '}
            Hasil AI ini baru mengisi form sebagai <strong>draf sementara</strong>{' '}
            dan <strong>belum tersimpan di PostgreSQL</strong>. Periksa atau ubah
            isi form di bawah, lalu tekan <em>Konfirmasi &amp; Simpan Tugas</em>.
          </div>
        )}

        {isAiDraftMode &&
          aiDraft &&
          (aiDraft.meta.promptInjectionDetected ||
            aiDraft.meta.warnings.length > 0 ||
            aiDraft.meta.fallbacksApplied.length > 0) && (
            <div className="norm-warning-box" role="alert">
              <div className="norm-warning-title">
                {aiDraft.meta.promptInjectionDetected
                  ? 'Proteksi Normalizer Aktif (Indikasi Prompt Injection)'
                  : 'Informasi Normalisasi & Fallback Output'}
              </div>
              {aiDraft.meta.warnings.map((warn, idx) => (
                <p key={idx} className="norm-warning-text">
                  {warn}
                </p>
              ))}
              {aiDraft.meta.fallbacksApplied.length > 0 && (
                <div className="fallback-pill-row">
                  <span className="fallback-label">Fallback diterapkan:</span>
                  {aiDraft.meta.fallbacksApplied.map((field) => (
                    <code key={field} className="fallback-pill">
                      {field}
                    </code>
                  ))}
                </div>
              )}
            </div>
          )}

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="field">
            <label htmlFor="task-title">Judul Tugas *</label>
            <input
              id="task-title"
              type="text"
              placeholder="Contoh: Implementasi JWT Auth NestJS"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              maxLength={150}
            />
          </div>

          <div className="field">
            <label htmlFor="task-desc">Deskripsi</label>
            <textarea
              id="task-desc"
              rows={3}
              placeholder="Detail pekerjaan atau catatan tambahan..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
            />
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="task-category">Kategori</label>
              <select
                id="task-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="task-priority">Prioritas</label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
              >
                <option value="low">Rendah</option>
                <option value="medium">Sedang</option>
                <option value="high">Tinggi</option>
              </select>
            </div>
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="task-status">Status</label>
              <select
                id="task-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
              >
                <option value="todo">Belum Mulai</option>
                <option value="in_progress">Dikerjakan</option>
                <option value="done">Selesai</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="task-due">Deadline (Opsional)</label>
              <input
                id="task-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-outline"
              onClick={onClose}
              disabled={isSaving}
            >
              {isAiDraftMode ? 'Buang Draf' : 'Batal'}
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSaving}
            >
              {isSaving
                ? 'Menyimpan...'
                : editingTask
                  ? 'Simpan Perubahan'
                  : isAiDraftMode
                    ? 'Konfirmasi & Simpan Tugas'
                    : 'Simpan Tugas'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
