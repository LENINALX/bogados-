import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AppointmentsService } from './appointments.service';
import {
  CreateAppointmentDto,
  DateAvailabilityQueryDto,
  SetDateAvailabilityDto,
  ListAppointmentsQueryDto,
  SetAvailabilityDto,
  SlotsQueryDto,
  UpdateAppointmentStatusDto,
} from './dto/appointment.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser, JwtPayloadUser } from '../common/decorators/current-user.decorator';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { attachmentDisposition } from '../common/utils/content-disposition';

@ApiTags('appointments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ version: '1' })
export class AppointmentsController {
  constructor(private appointments: AppointmentsService) {}

  @Get('lawyers/:id/availability')
  @ApiOperation({ summary: 'Disponibilidad semanal de un abogado (hora local de la firma)' })
  getAvailability(@Param('id', ParseIdPipe) id: string, @CurrentUser() user: JwtPayloadUser) {
    return this.appointments.getAvailability(id, user);
  }

  @Put('lawyers/:id/availability')
  @Roles(Role.ADMIN, Role.ABOGADO)
  @ApiOperation({ summary: 'Reemplazar la disponibilidad (abogado: solo la suya)' })
  setAvailability(
    @Param('id', ParseIdPipe) id: string,
    @Body() dto: SetAvailabilityDto,
    @CurrentUser() user: JwtPayloadUser,
  ) {
    return this.appointments.setAvailability(id, dto, user);
  }

  @Get('lawyers/:id/availability/dates')
  @ApiOperation({ summary: 'Disponibilidad por fechas concretas (sustituye a la semanal esos días)' })
  getDateAvailability(
    @Param('id', ParseIdPipe) id: string,
    @Query() query: DateAvailabilityQueryDto,
    @CurrentUser() user: JwtPayloadUser,
  ) {
    return this.appointments.getDateAvailability(id, query, user);
  }

  @Put('lawyers/:id/availability/dates/:date')
  @Roles(Role.ADMIN, Role.ABOGADO)
  @ApiOperation({ summary: 'Fijar la disponibilidad de una fecha (sin franjas = ese día no atiende)' })
  setDateAvailability(
    @Param('id', ParseIdPipe) id: string,
    @Param('date') date: string,
    @Body() dto: SetDateAvailabilityDto,
    @CurrentUser() user: JwtPayloadUser,
  ) {
    return this.appointments.setDateAvailability(id, date, dto, user);
  }

  @Delete('lawyers/:id/availability/dates/:date')
  @Roles(Role.ADMIN, Role.ABOGADO)
  @ApiOperation({ summary: 'Quitar la disponibilidad de una fecha: vuelve a regir la semanal' })
  clearDateAvailability(
    @Param('id', ParseIdPipe) id: string,
    @Param('date') date: string,
    @CurrentUser() user: JwtPayloadUser,
  ) {
    return this.appointments.clearDateAvailability(id, date, user);
  }

  @Get('appointments/lawyers')
  @ApiOperation({ summary: 'Abogados con disponibilidad (a quién se puede pedir cita)' })
  lawyers(@CurrentUser() user: JwtPayloadUser) {
    return this.appointments.bookableLawyers(user);
  }

  @Get('appointments/slots')
  @ApiOperation({ summary: 'Huecos libres de un abogado' })
  slots(@Query() query: SlotsQueryDto, @CurrentUser() user: JwtPayloadUser) {
    return this.appointments.slots(query, user);
  }

  @Get('appointments')
  @ApiOperation({ summary: 'Citas (cliente: las suyas · abogado: su agenda · admin: la firma)' })
  list(@Query() query: ListAppointmentsQueryDto, @CurrentUser() user: JwtPayloadUser) {
    return this.appointments.list(query, user);
  }

  @Get('appointments/:id/calendar')
  @ApiOperation({ summary: 'Descargar cita como archivo iCalendar (ICS)' })
  async calendar(@Param('id', ParseIdPipe) id: string, @CurrentUser() user: JwtPayloadUser) {
    const file = await this.appointments.calendar(id, user);
    return new StreamableFile(file.buffer, {
      type: 'text/calendar; charset=utf-8',
      disposition: attachmentDisposition(file.fileName),
      length: file.buffer.length,
    });
  }

  @Post('appointments')
  @ApiOperation({
    summary: 'Crear cita (cliente: queda pendiente y solo en huecos libres · despacho: confirmada)',
  })
  create(@Body() dto: CreateAppointmentDto, @CurrentUser() user: JwtPayloadUser) {
    return this.appointments.create(dto, user);
  }

  @Patch('appointments/:id/status')
  @ApiOperation({ summary: 'Confirmar, cancelar o completar (cliente: solo cancelar las suyas)' })
  updateStatus(
    @Param('id', ParseIdPipe) id: string,
    @Body() dto: UpdateAppointmentStatusDto,
    @CurrentUser() user: JwtPayloadUser,
  ) {
    return this.appointments.updateStatus(id, dto, user);
  }
}
