import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { validationExceptionFactory } from '../../validation-messages';
import { GenerateDocumentDto } from './generate-document.dto';

/** Igual que el ValidationPipe global de main.ts. */
const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  exceptionFactory: validationExceptionFactory,
});

const valid = { template: 'demanda', format: 'pdf', court: ' Unidad Judicial Civil de Manta ', opposingParty: ' Empresa X ' };

async function messagesOf(body: Record<string, unknown>): Promise<string[]> {
  try {
    await pipe.transform(body, { type: 'body', metatype: GenerateDocumentDto });
    return [];
  } catch (err) {
    expect(err).toBeInstanceOf(BadRequestException);
    return ((err as BadRequestException).getResponse() as { message: string[] }).message;
  }
}

describe('GenerateDocumentDto', () => {
  it('acepta un cuerpo válido y recorta espacios', async () => {
    const dto = (await pipe.transform(valid, { type: 'body', metatype: GenerateDocumentDto })) as GenerateDocumentDto;
    expect(dto.court).toBe('Unidad Judicial Civil de Manta');
    expect(dto.opposingParty).toBe('Empresa X');
  });

  it('la contraparte es opcional', async () => {
    expect(await messagesOf({ ...valid, opposingParty: undefined })).toEqual([]);
  });

  it.each([
    ['juzgado vacío', { court: '' }, 'Indica el juzgado'],
    ['juzgado solo con espacios', { court: '   ' }, 'Indica el juzgado'],
    ['juzgado de más de 200', { court: 'x'.repeat(201) }, 'Juzgado: máximo 200 caracteres'],
    ['juzgado con salto de línea', { court: 'Unidad\nJudicial' }, 'Juzgado: no puede tener saltos de línea ni caracteres de control'],
    ['contraparte de más de 200', { opposingParty: 'x'.repeat(201) }, 'Contraparte: máximo 200 caracteres'],
    ['plantilla desconocida', { template: 'sentencia' }, 'Plantilla no válida'],
    ['formato desconocido', { format: 'exe' }, 'Formato no válido: elige Word (docx) o PDF'],
  ])('rechaza %s con mensaje en español', async (_caso, patch, message) => {
    expect(await messagesOf({ ...valid, ...patch })).toContain(message);
  });

  it('admite exactamente 200 caracteres en el juzgado', async () => {
    expect(await messagesOf({ ...valid, court: 'x'.repeat(200) })).toEqual([]);
  });

  it('ningún mensaje queda en inglés ni con el genérico «no tiene el formato correcto»', async () => {
    const messages = await messagesOf({ template: 1, format: null, court: '' });
    expect(messages.length).toBeGreaterThan(0);
    for (const m of messages) {
      expect(m).not.toMatch(/must|should|formato correcto/);
    }
  });
});
