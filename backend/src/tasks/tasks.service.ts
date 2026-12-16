import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { Task, TaskPriority, TaskStatus } from './entities/task.entity';

interface FindTasksFilter {
  status?: TaskStatus;
  priority?: TaskPriority;
  search?: string;
}

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task)
    private readonly tasksRepository: Repository<Task>,
  ) {}

  private validateNumericId(id: string): void {
    if (!/^\d+$/.test(id)) {
      throw new BadRequestException('ID tugas harus berupa angka valid');
    }
  }

  // Semua query menggunakan parameterized query TypeORM untuk memitigasi SQL Injection
  async findAllByUser(userId: string, filters: FindTasksFilter): Promise<Task[]> {
    const qb = this.tasksRepository
      .createQueryBuilder('task')
      .where('task.user_id = :userId', { userId })
      .orderBy('task.created_at', 'DESC');

    if (filters.status && ['todo', 'in_progress', 'done'].includes(filters.status)) {
      qb.andWhere('task.status = :status', { status: filters.status });
    }

    if (filters.priority && ['low', 'medium', 'high'].includes(filters.priority)) {
      qb.andWhere('task.priority = :priority', { priority: filters.priority });
    }

    if (filters.search && filters.search.trim().length > 0) {
      qb.andWhere(
        '(task.title ILIKE :search OR task.description ILIKE :search OR task.category ILIKE :search)',
        { search: `%${filters.search.trim()}%` },
      );
    }

    return qb.getMany();
  }

  async findOneByUser(id: string, userId: string): Promise<Task> {
    this.validateNumericId(id);
    const task = await this.tasksRepository.findOne({
      where: { id, userId },
    });
    if (!task) {
      throw new NotFoundException('Tugas tidak ditemukan');
    }
    return task;
  }

  async create(userId: string, dto: CreateTaskDto): Promise<Task> {
    const task = this.tasksRepository.create({
      title: dto.title.trim(),
      description: dto.description?.trim() ?? '',
      category: dto.category?.trim() || 'Kuliah',
      priority: dto.priority ?? 'medium',
      status: dto.status ?? 'todo',
      dueDate: dto.dueDate || null,
      userId,
    });
    return this.tasksRepository.save(task);
  }

  async update(id: string, userId: string, dto: UpdateTaskDto): Promise<Task> {
    const task = await this.findOneByUser(id, userId);

    if (dto.title !== undefined) task.title = dto.title.trim();
    if (dto.description !== undefined) task.description = dto.description.trim();
    if (dto.category !== undefined) task.category = dto.category.trim() || 'Kuliah';
    if (dto.priority !== undefined) task.priority = dto.priority;
    if (dto.status !== undefined) task.status = dto.status;
    if (dto.dueDate !== undefined) task.dueDate = dto.dueDate || null;

    return this.tasksRepository.save(task);
  }

  async remove(id: string, userId: string): Promise<{ message: string; id: string }> {
    const task = await this.findOneByUser(id, userId);
    await this.tasksRepository.remove(task);
    return {
      message: 'Tugas berhasil dihapus',
      id,
    };
  }
}
