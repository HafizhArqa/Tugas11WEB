import {
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { TaskPriority, TaskStatus } from '../entities/task.entity';

export class CreateTaskDto {
  @IsString()
  @IsNotEmpty({ message: 'Judul tugas wajib diisi' })
  @MaxLength(150, { message: 'Judul tugas maksimal 150 karakter' })
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000, { message: 'Deskripsi maksimal 1000 karakter' })
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50, { message: 'Kategori maksimal 50 karakter' })
  category?: string;

  @IsOptional()
  @IsIn(['low', 'medium', 'high'], {
    message: 'Prioritas harus low, medium, atau high',
  })
  priority?: TaskPriority;

  @IsOptional()
  @IsIn(['todo', 'in_progress', 'done'], {
    message: 'Status harus todo, in_progress, atau done',
  })
  status?: TaskStatus;

  @IsOptional()
  @IsDateString({}, { message: 'Format tanggal deadline harus YYYY-MM-DD' })
  dueDate?: string | null;
}
