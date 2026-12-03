import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { MovementsService } from './movements.service';
import { CreateMovementDto } from './dto/movement.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser, JwtPayloadUser } from '../common/decorators/current-user.decorator';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';

@ApiTags('movements')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'cases/:caseId/movements', version: '1' })
export class MovementsController {
  constructor(private movements: MovementsService) {}

  @Get()
  @ApiOperation({ summary: 'Movimientos del proceso (cliente: solo los explicados, sin el texto procesal)' })
  list(@Param('caseId', ParseIdPipe) caseId: string, @CurrentUser() user: JwtPayloadUser) {
    return this.movements.list(caseId, user);
  }

  @Post()
  @Roles(Role.ADMIN, Role.ABOGADO)
  @ApiOperation({ summary: 'Registrar un movimiento; puede abrir un término y avisar al cliente' })
  create(
    @Param('caseId', ParseIdPipe) caseId: string,
    @Body() dto: CreateMovementDto,
    @CurrentUser() user: JwtPayloadUser,
  ) {
    return this.movements.create(caseId, dto, user);
  }
}
