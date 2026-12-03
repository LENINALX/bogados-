import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { MovementsService } from './movements.service';
import { CreateMovementDto, VoidMovementDto } from './dto/movement.dto';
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

  @Post(':id/void')
  @HttpCode(200)
  @Roles(Role.ADMIN, Role.ABOGADO)
  @ApiOperation({ summary: 'Anular un movimiento registrado por error (autor o admin); deja de verlo el cliente' })
  void(
    @Param('caseId', ParseIdPipe) caseId: string,
    @Param('id', ParseIdPipe) id: string,
    @Body() dto: VoidMovementDto,
    @CurrentUser() user: JwtPayloadUser,
  ) {
    return this.movements.void(caseId, id, dto, user);
  }
}
