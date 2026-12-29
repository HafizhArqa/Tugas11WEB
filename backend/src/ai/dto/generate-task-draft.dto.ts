import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class GenerateTaskDraftDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Teks catatan tugas harus berupa string' })
  @IsNotEmpty({ message: 'Teks catatan tugas wajib diisi' })
  @MinLength(5, {
    message: 'Teks catatan terlalu singkat (minimal 5 karakter)',
  })
  @MaxLength(600, {
    message: 'Teks catatan terlalu panjang (maksimal 600 karakter)',
  })
  prompt: string;
}
