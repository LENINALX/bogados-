import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, Max, Min, ValidateIf } from 'class-validator';
import { MAX_TERM_DAYS } from '../../terms/business-days';
import { ToBoolean } from '../../common/decorators/to-boolean.decorator';
import { EmptyToNull, IsId, IsYmd, TextField } from '../../common/validation/validators';
import { TASK_TITLE_MAX, TASK_TITLE_MIN } from '../../tasks/dto/task.dto';

/** Tipos de movimiento del proceso, con el nombre que ven el despacho y el cliente. */
export const MOVEMENT_KIND_LABELS = {
  providencia: 'Providencia',
  auto: 'Auto',
  decreto: 'Decreto',
  sentencia: 'Sentencia',
  razon: 'Razón',
  otro: 'Otro movimiento',
} as const;
export type MovementKind = keyof typeof MOVEMENT_KIND_LABELS;
export const MOVEMENT_KINDS = Object.keys(MOVEMENT_KIND_LABELS) as MovementKind[];

export const MOVEMENT_TEXT_MIN = 3;
export const MOVEMENT_TEXT_MAX = 10000;
export const MOVEMENT_SUMMARY_MAX = 1000;

export class CreateMovementDto {
  @ApiProperty({ enum: MOVEMENT_KINDS })
  @IsIn(MOVEMENT_KINDS, { message: `Tipo de movimiento no válido: ${MOVEMENT_KINDS.join(', ')}` })
  kind!: MovementKind;

  @ApiProperty({ example: '2026-11-12', description: 'Fecha en que se notificó: desde ella corre el término' })
  @IsYmd('La fecha de notificación')
  notifiedOn!: string;

  @ApiProperty({ maxLength: MOVEMENT_TEXT_MAX, description: 'Texto del SATJE o del casillero (solo despacho)' })
  @TextField({ label: 'Texto del movimiento', min: MOVEMENT_TEXT_MIN, max: MOVEMENT_TEXT_MAX, multiline: true })
  text!: string;

  @ApiPropertyOptional({ example: 3, description: 'Si abre un término: días hábiles (el vencimiento lo calcula el servidor)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'termDays debe ser un número entero de días hábiles' })
  @Min(1, { message: `El término debe ser de 1 a ${MAX_TERM_DAYS} días hábiles` })
  @Max(MAX_TERM_DAYS, { message: `El término debe ser de 1 a ${MAX_TERM_DAYS} días hábiles` })
  termDays?: number;

  @ApiPropertyOptional({ description: 'Qué hay que hacer en el término (obligatorio con termDays)' })
  @ValidateIf((o: CreateMovementDto) => o.termDays !== undefined)
  @TextField({ label: 'Qué hay que hacer', min: TASK_TITLE_MIN, max: TASK_TITLE_MAX })
  taskTitle?: string;

  @ApiPropertyOptional({ description: 'Responsable del término (por defecto, el abogado del caso)' })
  @IsOptional()
  @EmptyToNull()
  @IsId('El responsable')
  assigneeId?: string | null;

  @ApiPropertyOptional({
    maxLength: MOVEMENT_SUMMARY_MAX,
    description: 'Explicación en lenguaje claro para el cliente; vacío = no se le comunica',
  })
  @IsOptional()
  @EmptyToNull()
  @ValidateIf((o: CreateMovementDto) => o.clientSummary !== null && o.clientSummary !== undefined)
  @TextField({ label: 'Explicación para el cliente', min: 1, max: MOVEMENT_SUMMARY_MAX, multiline: true })
  clientSummary?: string | null;

  @ApiPropertyOptional({ default: true, description: 'Con explicación: avisar también por email al cliente' })
  @IsOptional()
  @ToBoolean()
  @IsBoolean({ message: 'notifyClient debe ser true o false' })
  notifyClient?: boolean;
}

export const VOID_REASON_MIN = 5;
export const VOID_REASON_MAX = 500;

export class VoidMovementDto {
  @ApiProperty({ minLength: VOID_REASON_MIN, maxLength: VOID_REASON_MAX, example: 'Registrado en el caso equivocado' })
  @TextField({ label: 'Motivo', min: VOID_REASON_MIN, max: VOID_REASON_MAX })
  reason!: string;

  @ApiPropertyOptional({ default: false, description: 'Borrar también su término, si sigue pendiente' })
  @IsOptional()
  @ToBoolean()
  @IsBoolean({ message: 'deleteTask debe ser true o false' })
  deleteTask?: boolean;
}
