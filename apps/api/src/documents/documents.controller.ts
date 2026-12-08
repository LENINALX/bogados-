import {
  Controller,
  Body,
  Get,
  Header,
  Param,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { DocumentsService } from './documents.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser, JwtPayloadUser } from '../common/decorators/current-user.decorator';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { documentUploadOptions } from './upload.config';
import { GenerateDocumentDto } from './dto/generate-document.dto';
import { RateLimit } from '../common/rate-limit/request-rate-limit';

@ApiTags('documents')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ version: '1' })
export class DocumentsController {
  constructor(private documents: DocumentsService) {}

  @Get('cases/:caseId/documents')
  @ApiOperation({ summary: 'Listar documentos del caso (ACL, paginado)' })
  list(
    @Param('caseId', ParseIdPipe) caseId: string,
    @CurrentUser() user: JwtPayloadUser,
    @Query() query: PaginationQueryDto,
  ) {
    return this.documents.list(caseId, user, query);
  }

  @Post('cases/:caseId/documents')
  @RateLimit('upload')
  @UseInterceptors(FileInterceptor('file', documentUploadOptions))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        sharedWithClient: { type: 'string', example: 'true' },
      },
    },
  })
  @ApiOperation({ summary: 'Subir documento (multipart)' })
  upload(
    @Param('caseId', ParseIdPipe) caseId: string,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: Request,
    @CurrentUser() user: JwtPayloadUser,
  ) {
    const shared = (req.body as { sharedWithClient?: string })?.sharedWithClient;
    return this.documents.upload(caseId, file, shared, user);
  }

  @Post('cases/:caseId/documents/generate')
  @RateLimit('generate')
  @ApiOperation({ summary: 'Generar un escrito desde una plantilla y guardarlo en el caso' })
  generate(
    @Param('caseId', ParseIdPipe) caseId: string,
    @Body() input: GenerateDocumentDto,
    @CurrentUser() user: JwtPayloadUser,
  ) {
    return this.documents.generateFromTemplate(caseId, input, user);
  }

  @Get('documents/:id/download')
  @ApiOperation({ summary: 'Descargar documento con ACL' })
  // Siempre como descarga (Content-Disposition: attachment, lo pone el servicio) y sin
  // que el navegador adivine el tipo ni ejecute nada si alguien abre la URL directamente
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Content-Security-Policy', "default-src 'none'; sandbox")
  @Header('Cache-Control', 'private, no-store')
  download(@Param('id', ParseIdPipe) id: string, @CurrentUser() user: JwtPayloadUser) {
    // StreamableFile ya fija Content-Type, Content-Disposition y Content-Length
    return this.documents.download(id, user);
  }
}
