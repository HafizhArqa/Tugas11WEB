import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthenticatedUser } from '../auth/jwt.strategy';
import { AiService } from './ai.service';
import { GenerateTaskDraftDto } from './dto/generate-task-draft.dto';

// Seluruh endpoint /api/ai diproteksi JwtAuthGuard (wajib Authorization: Bearer <token>)
@UseGuards(JwtAuthGuard)
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  // Rate limit khusus AI: maks 10 request / 60 detik per IP (mitigasi OWASP LLM10)
  // Endpoint bersifat stateless (HANYA mengembalikan draf, tidak menulis ke PostgreSQL)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('task-draft')
  generateTaskDraft(
    @Request() req: { user: AuthenticatedUser },
    @Body() dto: GenerateTaskDraftDto,
  ) {
    return this.aiService.generateTaskDraft(dto, req.user.userId);
  }
}
