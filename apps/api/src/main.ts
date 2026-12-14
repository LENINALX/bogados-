import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { validationExceptionFactory } from './validation-messages';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  // Parámetros de la URL planos: «?page[toString]=1» no se convierte en un objeto (daba 500)
  app.getHttpAdapter().getInstance().set('query parser', 'simple');
  // Detrás de un proxy de confianza (nginx, Caddy…): req.ip es la IP real (último salto de
  // X-Forwarded-For), no la del proxy. Sin esto, todos los visitantes compartirían el límite por IP.
  // Sin proxy se deja apagado: esa cabecera la escribiría el propio cliente.
  if (config.get<string>('TRUSTED_PROXY') === 'true') {
    app.getHttpAdapter().getInstance().set('trust proxy', 1);
  }

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  const configuredOrigins = config
    .get<string>('CORS_ORIGIN', 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.enableCors({
    // Expo Go usa un origen dinámico (exp://...) en web; nativo no requiere CORS.
    // En desarrollo aceptamos Expo y la app web. En producción solo los orígenes configurados.
    origin: (origin, callback) => {
      const expoDevelopmentOrigin =
        process.env.NODE_ENV !== 'production' &&
        !!origin &&
        /^(https?|exp):\/\//.test(origin);
      callback(null, !origin || configuredOrigins.includes(origin) || expoDevelopmentOrigin);
    },
    credentials: true,
  });

  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      // Sin conversión implícita: un objeto no pasa como texto ni «false» como true.
      // Los números llevan @Type(() => Number) y los booleanos @ToBoolean().
      transformOptions: { enableImplicitConversion: false },
      // Los mensajes por defecto de class-validator, en español (los propios ya lo están)
      exceptionFactory: validationExceptionFactory,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new TransformInterceptor());

  if (config.get<boolean>('swagger', true)) {
    const swagger = new DocumentBuilder()
      .setTitle('Bogados API')
      .setDescription(
        'API REST dedicada para gestión legal multi-tenant (casos, documentos, mensajes, tareas, notificaciones, portal cliente).',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swagger);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = config.get<number>('PORT', 3001);
  await app.listen(port, '0.0.0.0');
  console.log(`Bogados API escuchando en http://localhost:${port}`);
  if (config.get<boolean>('swagger', true))
    console.log(`Swagger: http://localhost:${port}/api/docs`);
}

bootstrap();
