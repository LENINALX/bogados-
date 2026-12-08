# Presentación final: guion de la demo

**Duración:** 13 minutos de presentación y 2 de preguntas (15 en total). Cada persona explica su módulo y lo que hizo en el tablero.

**Plan B:** si algo falla en vivo, se pone el [vídeo de la demo](../demo/demo-bogados.webm) (2 min) y se sigue hablando encima. Las [capturas](../capturas) sirven para las diapositivas.

## Reparto y tiempos

| Min | Bloque | Presenta | Qué se ve |
|---|---|---|---|
| 0:00 | 1. Problema y propuesta | Israel | Diapositiva: los tres dolores (vigilar el SATJE, calcular términos, informar al cliente) |
| 1:30 | 2. Demo del núcleo: del juzgado al cliente | Guzman | En vivo: abogado → providencia → término → portal del cliente |
| 5:00 | 3. Agenda, plazos, estadísticas y pruebas | Jipson | En vivo: Plazos, Agenda, Estadísticas; los E2E en el CI |
| 6:30 | 4. Accesos, seguridad y diseño | Israel | En vivo: login con código, Accesos, Seguridad de la cuenta; la landing |
| 8:30 | 5. Backend | Abigail | Diapositiva de arquitectura y la búsqueda global en vivo |
| 10:00 | 6. Infraestructura y app móvil | Lenin | Docker, CI, despliegue; la app en el móvil |
| 11:30 | 7. Cómo trabajamos y siguiente fase | Israel | Tablero, commits, CI; métricas y hoja de ruta |
| 13:00 | Preguntas | Todos | |

## Antes de empezar (10 minutos antes)

1. `docker compose up -d` (Postgres y Mailpit), `npm run db:seed`, la API y la web arrancadas (`npm run start:api` y la web en el puerto 3000).
2. Abrir tres ventanas del navegador, cada una con su sesión ya iniciada:
   - **abogado:** `abogado@demo.bogados`;
   - **cliente:** `cliente@demo.bogados`, en una ventana privada;
   - **admin:** `admin@demo.bogados`.

   En las tres, el código de firma es `firma-demo` y la contraseña `demo1234`.
3. Abrir Mailpit (`http://localhost:8025`) en otra pestaña, para enseñar el email al cliente.
4. Tener el texto de la providencia del bloque 2 copiado en el portapapeles.
5. Comprobar que el vídeo del plan B se abre.

## 1. Problema y propuesta (Israel, 1:30)

- Un abogado litigante revisa el SATJE proceso por proceso. Calcula los términos de cabeza, descontando fines de semana y feriados. Y contesta por WhatsApp «¿cómo va lo mío?» una y otra vez.
- Un término vencido puede costar el caso. Ninguna herramienta extranjera conoce el SATJE ni los feriados de Ecuador.
- **Bogados** se centra en ese problema local: vigilar el proceso, calcular el término y avisar al cliente. Lo demás (casos, documentos, citas, portal) es la base sobre la que funciona.
- Para quién: abogados independientes y despachos de 1 a 10 abogados, empezando por Manabí.

## 2. Demo del núcleo (Guzman, 3:30)

En la ventana del **abogado**:

1. Panel: «Hoy» muestra las citas del día y los vencimientos de la semana.
2. Abrir el caso **Demanda laboral, despido injustificado**. Señalar el número de proceso (`13284-2026-00123`) y el botón «Consultar en SATJE».
3. En **Movimientos del proceso**, pulsar «Registrar» y pegar:

   > PROVIDENCIA. Agréguese al proceso el escrito presentado por la parte demandada. Se concede a la parte actora el término de tres (3) días para que se pronuncie sobre la prueba anunciada.

4. Señalar «Encontrado en el texto: 3 días» y el vencimiento calculado en días hábiles, que se salta el fin de semana y los feriados. Decir: **el abogado siempre lo confirma; Bogados nunca crea un término solo**.
5. En «Qué hay que hacer», escribir *Responder sobre la prueba anunciada*.
6. Marcar «Explicárselo a Carla Cliente» y escribir:

   > El juez nos pide responder a las pruebas de la empresa. Lo presentaremos antes del miércoles; no tienes que hacer nada.

7. Pulsar «Registrar y crear el término».

En la ventana del **cliente**, recargar el caso. Carla ve solo la explicación, nunca el texto procesal. En Mailpit se ve el email que le llegó.

Cierre del bloque: «Lo que antes eran tres tareas manuales (revisar, calcular y explicar) aquí es un paso de un minuto».

## 3. Agenda, plazos, estadísticas y pruebas (Jipson, 1:30)

- **Plazos:** el término recién creado aparece con su responsable y su fecha; los vencidos se marcan.
- **Agenda:** citas sin solapes, horarios disponibles y «Añadir a mi calendario» (.ics). El cliente pide citas desde su portal.
- **Estadísticas** (ventana del admin): casos por mes y por materia, carga por abogado y «Seguimiento de los procesos» (procesos vigilados, movimientos, términos a tiempo y avisos al cliente).
- **Pruebas:** 9 flujos end-to-end con Playwright contra la app real, que se ejecutan en el CI en cada cambio. Ejemplos: login con código, bloqueo tras 5 fallos, registro de firma, citas, solicitud de caso, la providencia de este bloque y cerrar todas las sesiones.

## 4. Accesos, seguridad y diseño (Israel, 2:00)

- **Entrar:** código de 6 dígitos por email, que la firma puede exigir a su equipo. Bloqueo tras 5 fallos. Aviso por email al entrar desde un dispositivo nuevo.
- **Sesiones:** «Cerrar sesión en todos los dispositivos» desde Seguridad de la cuenta. El token de la API nunca llega al navegador: lo añade el servidor desde una cookie cifrada.
- **Datos:** cada firma está aislada de las demás. Los documentos internos nunca se ven en el portal. Los archivos subidos se comprueban por su contenido, no solo por la extensión. Y hay un límite de peticiones en toda la API, más estricto en subidas, búsquedas y exportaciones.
- **Control:** Admin › Accesos (quién entró y desde dónde) y Admin › Actividad (todo lo que pasa en la firma). Los datos personales caducados se borran solos, según la LOPDP.
- **Diseño:** paleta neutra 60-30-10, una sola acción principal por pantalla, modo oscuro, móvil y contraste AA. Enseñar la landing un momento.

## 5. Backend (Abigail, 1:30)

Diapositiva de arquitectura:

```
Navegador → Web (Next.js 15) → pasarela /api/nest → API (NestJS 11) → PostgreSQL (Prisma)
                                                          ↘ email (SMTP; Mailpit en local)
```

- API por módulos: auth, casos, documentos, movimientos, términos, tareas, citas, exportaciones, búsqueda y actividad. Swagger en `/api/docs`.
- Cálculo de términos en días hábiles con los feriados de cada firma (los nacionales se cargan solos al registrarla).
- Más de 600 tests de la API.
- En vivo: la **búsqueda global** (Ctrl K) encuentra casos, clientes y documentos y respeta lo que cada rol puede ver.

## 6. Infraestructura y app móvil (Lenin, 1:30)

- Monorepo con `apps/web` y `apps/api`. Todo arranca con `docker compose` y el seed deja una firma demo lista.
- CI en GitHub Actions en cada push: lint, tests, build, E2E y gitleaks, que falla si alguien sube una clave.
- Copias de seguridad con `npm run db:backup`; la restauración está probada.
- **Móvil:** la app se adapta al teléfono (barra inferior, área segura). La versión instalable con notificaciones es el siguiente paso.
- Lo que falta para producción: el servidor con HTTPS, el correo real y el proxy con la IP real (está en el tablero).

## 7. Cómo trabajamos y siguiente fase (Israel, 1:30)

- **Tablero Kanban:** cada tarea tiene un dueño según su módulo, la fecha y el commit que la cierra.
- **Commits** pequeños con mensajes en español y CI en verde antes de integrar.
- **Métrica principal:** procesos vigilados activos (está en Estadísticas).
- **Siguiente fase:**
  - la prueba técnica de la consulta automática del SATJE (si es viable, Bogados detecta los movimientos solo);
  - los recordatorios de vencimientos por email;
  - el despliegue en producción.

## Preguntas probables

| Pregunta | Respuesta corta |
|---|---|
| ¿Por qué no se lee el SATJE de forma automática? | Está en prueba técnica: hay que ver si la consulta pública se puede leer de forma estable y legítima. Mientras tanto, el abogado pega la providencia y el resto (término, aviso) ya es automático. |
| ¿Y si el cálculo del término se equivoca? | Bogados propone y el abogado confirma o corrige. Se muestra el desglose: los días contados y los fines de semana y feriados que se saltaron. Los feriados locales los carga el admin. |
| ¿Cómo se separan los datos de cada despacho? | Cada registro lleva el identificador de su firma y la API lo filtra en cada consulta. Un admin no puede ver ni tocar otra firma, y está cubierto por tests. |
| ¿Qué pasa si roban la contraseña? | Con la verificación en dos pasos hace falta el código del email. El dueño recibe un aviso de inicio de sesión nuevo y puede cerrar todas las sesiones de un clic. |
| ¿Cómo lo probaron? | Más de 600 tests de la API, más de 130 de la web y 9 flujos E2E en navegador real, todos en el CI. |
| ¿Cuánto costaría? | Es una hipótesis por validar: un plan individual mensual con prueba gratuita. Está en la propuesta de producto. |
