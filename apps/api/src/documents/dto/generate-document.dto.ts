import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { TextField } from '../../common/validation/validators';

export const LEGAL_DOCUMENT_TEMPLATES = [
  'demanda',
  'contestacion',
  'impulso',
  'poder',
] as const;

export type LegalDocumentTemplate = (typeof LEGAL_DOCUMENT_TEMPLATES)[number];

export const LEGAL_DOCUMENT_FORMATS = ['docx', 'pdf'] as const;

/** Juzgado y contraparte salen en el encabezado del escrito: una línea, como mucho 200 caracteres. */
export const GENERATE_TEXT_MAX = 200;

export class GenerateDocumentDto {
  @ApiProperty({ enum: LEGAL_DOCUMENT_TEMPLATES })
  @IsIn(LEGAL_DOCUMENT_TEMPLATES, { message: 'Plantilla no válida' })
  template!: LegalDocumentTemplate;

  @ApiProperty({ enum: LEGAL_DOCUMENT_FORMATS })
  @IsIn(LEGAL_DOCUMENT_FORMATS, { message: 'Formato no válido: elige Word (docx) o PDF' })
  format!: (typeof LEGAL_DOCUMENT_FORMATS)[number];

  @ApiProperty({ maxLength: GENERATE_TEXT_MAX })
  @TextField({ label: 'Juzgado', min: 1, max: GENERATE_TEXT_MAX, minMessage: 'Indica el juzgado' })
  court!: string;

  @ApiPropertyOptional({ maxLength: GENERATE_TEXT_MAX })
  @IsOptional()
  @TextField({ label: 'Contraparte', max: GENERATE_TEXT_MAX })
  opposingParty?: string;
}
