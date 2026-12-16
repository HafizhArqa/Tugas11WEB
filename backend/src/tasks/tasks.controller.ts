import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthenticatedUser } from '../auth/jwt.strategy';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TaskPriority, TaskStatus } from './entities/task.entity';
import { TasksService } from './tasks.service';

// Seluruh endpoint /api/tasks diproteksi JwtAuthGuard (wajib Authorization: Bearer <token>)
@UseGuards(JwtAuthGuard)
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get()
  findAll(
    @Request() req: { user: AuthenticatedUser },
    @Query('status') status?: TaskStatus,
    @Query('priority') priority?: TaskPriority,
    @Query('search') search?: string,
  ) {
    return this.tasksService.findAllByUser(req.user.userId, {
      status,
      priority,
      search,
    });
  }

  @Get(':id')
  findOne(
    @Request() req: { user: AuthenticatedUser },
    @Param('id') id: string,
  ) {
    return this.tasksService.findOneByUser(id, req.user.userId);
  }

  @Post()
  create(
    @Request() req: { user: AuthenticatedUser },
    @Body() dto: CreateTaskDto,
  ) {
    return this.tasksService.create(req.user.userId, dto);
  }

  @Patch(':id')
  update(
    @Request() req: { user: AuthenticatedUser },
    @Param('id') id: string,
    @Body() dto: UpdateTaskDto,
  ) {
    return this.tasksService.update(id, req.user.userId, dto);
  }

  @Delete(':id')
  remove(
    @Request() req: { user: AuthenticatedUser },
    @Param('id') id: string,
  ) {
    return this.tasksService.remove(id, req.user.userId);
  }
}
