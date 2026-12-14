# Bogados

Plataforma **SaaS de gestión legal** para abogados y despachos pequeños en Ecuador.

**Enfoque:** Bogados vigila los procesos judiciales del despacho, calcula los términos en días hábiles y mantiene informado al cliente, para que ningún abogado pierda un plazo ni pase la tarde contestando «¿cómo va mi caso?».

Sobre una base de expedientes, documentos y comunicación segura entre abogado y cliente, con **portal del cliente** y **multi-tenant** (`tenant_id`) desde el día 1.

| Documentos de producto | |
|---|---|
| [Propuesta de producto](docs/producto/propuesta.md) | Problema, cliente objetivo, núcleo, modelo de negocio, métricas, riesgos y hoja de ruta |
| [Encuesta a abogados](docs/producto/encuesta-abogados.md) | 33 preguntas y reglas para interpretar las respuestas ([script para crearla en Google Forms](docs/producto/crear-encuesta.gs)) |
| [Guía de entrevista](docs/producto/guia-entrevista.md) | Entrevista en profundidad con el abogado colaborador |
| [Paleta de colores](docs/paleta-de-colores.md) | Colores, tokens y contrastes |
| [Guion de la presentación final](docs/presentacion/guion-demo.md) | Reparto por persona y módulo, tiempos, pasos de la demo en vivo y preguntas probables |

## Capturas y vídeo de la demo

**[Vídeo de la demo (2 min)](docs/demo/demo-bogados.webm)**. Muestra el núcleo de la propuesta con los tres roles: el abogado pega una providencia, Bogados encuentra el término y calcula el vencimiento en días hábiles, el cliente ve la explicación en su portal y la administradora sigue los procesos, los accesos y la actividad.

| Despacho | Portal del cliente |
|---|---|
| ![Ficha del caso con movimientos y plazos](docs/capturas/05-caso.png) | ![El cliente ve la explicación del movimiento](docs/capturas/17-portal-caso.png) |
| ![Registrar una providencia: término encontrado en el texto](docs/capturas/07-registrar-movimiento.png) | ![Portal del cliente en el móvil](docs/capturas/20-movil-portal-caso.png) |

Todas las capturas (claro, oscuro y móvil, con los datos de la firma demo) están en [docs/capturas](docs/capturas):

| Pantalla | Archivo |
|---|---|
| Página pública y acceso | [01-landing](docs/capturas/01-landing.png) · [02-login](docs/capturas/02-login.png) |
| Abogado | [03-panel](docs/capturas/03-panel-abogado.png) · [04-casos](docs/capturas/04-casos.png) · [05-caso](docs/capturas/05-caso.png) · [06-movimientos](docs/capturas/06-movimientos-del-proceso.png) · [07-registrar-movimiento](docs/capturas/07-registrar-movimiento.png) · [08-plazos](docs/capturas/08-plazos.png) · [09-agenda](docs/capturas/09-agenda.png) |
| Administración | [10-panel](docs/capturas/10-panel-admin.png) · [11-estadísticas](docs/capturas/11-estadisticas.png) · [12-accesos](docs/capturas/12-accesos.png) · [13-actividad](docs/capturas/13-actividad.png) · [14-ajustes](docs/capturas/14-ajustes-de-la-firma.png) · [15-seguridad](docs/capturas/15-seguridad-de-la-cuenta.png) |
| Cliente | [16-portal](docs/capturas/16-portal-cliente.png) · [17-caso](docs/capturas/17-portal-caso.png) · [18-citas](docs/capturas/18-portal-citas.png) · [19-móvil](docs/capturas/19-movil-portal.png) · [20-móvil, caso](docs/capturas/20-movil-portal-caso.png) |
| Modo oscuro | [21-panel](docs/capturas/21-modo-oscuro-panel.png) · [22-caso](docs/capturas/22-modo-oscuro-caso.png) |

## Características (MVP)

| Módulo | Qué incluye |
|--------|-------------|
| **Casos** | CRUD, estados `intake → abierto → en_pausa → cerrado`, abogado asignado, filtros + paginación |
| **Roles** | Admin, Abogado, Cliente + aislamiento por tenant |
| **Documentos** | Subida/descarga, flag *compartido con cliente* vs interno |
| **Mensajes** | Hilo por caso entre participantes |
| **Notas / timeline** | Internas (solo firma) o visibles al cliente + auditoría |
| **Movimientos del proceso** | El despacho pega la providencia del SATJE o del casillero; Bogados reconoce el tipo y el término («tres (3) días»), calcula el vencimiento en días hábiles con los feriados de la firma (el abogado lo confirma) y crea la tarea. Si el abogado escribe una explicación, el cliente la ve en su portal y le llega por email (nunca el texto procesal) |
| **Tareas / plazos** | `CaseTask` con vencimiento, asignatario, listado overdue |
| **Notificaciones** | In-app al cambiar estado, nuevo mensaje o doc compartido |
| **Dashboard** | Conteos por estado, docs, mensajes, roles, tareas |
| **Portal cliente** | Login, estado del caso, docs compartidos, mensajes |
| **Cuentas** | Invitación por email (el usuario elige su contraseña), recuperar contraseña; cambiarla cierra las demás sesiones |
| **Solicitud de caso** | El cliente pide un caso desde el portal; el admin lo acepta (asigna abogado), aplaza o rechaza con motivo; emails en cada paso |
| **Citas** | Disponibilidad semanal por abogado, el cliente pide cita en huecos libres (sin dobles reservas), el despacho confirma/cancela/completa, emails y recordatorio 24 h antes |
| **API dedicada** | NestJS + JWT + Swagger + helmet (`apps/api`) |

### Pantallas web (staff)

| Ruta | Qué muestra |
|------|-------------|
| `/dashboard` | KPIs, casos por estado, próximos plazos (7 días), carga por abogado (admin), listado de casos |
| `/casos/nuevo` | Alta de caso; el abogado ve clientes de sus casos y puede buscar otro por email exacto |
| `/casos/[id]` | **Movimientos del proceso**, documentos, notas, **timeline unificado** (notas + eventos), **tareas y plazos**, mensajes |
| `/tareas` | "Mis plazos": pendientes, vencidas, próximos 3 días, completadas (admin: toda la firma) |
| `/agenda` | Próximas citas (confirmar/cancelar/completar), programar cita, editar mi disponibilidad |
| `/portal/citas` | Cliente: sus citas y pedir una nueva en un hueco libre |
| `/portal/solicitar` | Cliente: solicitar un caso nuevo (queda "En revisión") |
| Dashboard (admin) | "Solicitudes de clientes" por decidir; en la ficha del caso, panel aceptar / aplazar / rechazar |
| `/admin/usuarios` | Solo admin: invitar usuarios por email, reenviar invitación, cambiar rol, activar/desactivar |
| Header | Campana de notificaciones con contador y "marcar todas como leídas" |
| `/recuperar` · `/restablecer` | Públicas: pedir enlace de recuperación · definir contraseña (invitación o recuperación) |

**Diferido:** facturación, e-firma, calendarios, app nativa, IA.

## Stack

| Capa | Tecnología |
|------|------------|
| **apps/web** | Next.js 15 (App Router, React 19) + TypeScript + Tailwind — UI y NextAuth |
| **apps/api** | **NestJS** + TypeScript + Prisma — backend REST versionado |
| **Prisma** | PostgreSQL (esquema compartido en `prisma/`) |
| **Auth** | NextAuth valida contra la API Nest y guarda su **JWT** en la sesión (cookie cifrada) |
| **Docker Compose** | Postgres (+ perfil `full` con contenedores API y web) |

## Puertos

| Servicio | URL |
|----------|-----|
| Frontend (Next.js) | [http://localhost:3000](http://localhost:3000) |
| **API NestJS** | [http://localhost:3001](http://localhost:3001) |
| Swagger / OpenAPI | [http://localhost:3001/api/docs](http://localhost:3001/api/docs) |
| Health | `GET /api/v1/health` · Ready `GET /api/v1/health/ready` |
| Mailpit (emails de prueba) | [http://localhost:8025](http://localhost:8025) · SMTP en `:1025` |

## Requisitos

- Node.js ≥ 22 (el mismo que usan el CI y las imágenes Docker)
- Docker / Docker Compose
- npm

## Cómo ejecutar en local

```bash
# 1) Clonar
git clone https://github.com/LENINALX/bogados-.git
cd bogados-

# 2) Variables de entorno
cp .env.example .env
cp .env apps/web/.env
cp apps/api/.env.example apps/api/.env
# Edita NEXTAUTH_SECRET y JWT_SECRET (openssl rand -base64 32)
# NEXT_PUBLIC_API_URL=http://localhost:3001/api/v1

# 3) Base de datos y buzón de pruebas (los emails se ven en http://localhost:8025)
docker compose up -d postgres mailpit

# 4) Dependencias
npm install

# 5) Migrar y sembrar datos demo
npx prisma migrate deploy
npm run db:seed

# 6) Arrancar API Nest (terminal 1)
npm run dev:api
# equivalente: cd apps/api && npm run start:dev

# 7) Arrancar web (terminal 2)
npm run dev

# 8) App móvil (otra terminal, desde la carpeta movile)
cd ../movile
npm install
# En Android Emulator usa 10.0.2.2; en iOS Simulator usa localhost.
# Para un teléfono físico configura EXPO_PUBLIC_API_URL con la IP LAN del PC,
# por ejemplo http://192.168.1.25:3001/api/v1 (misma Wi-Fi).
npm start
```

Abre [http://localhost:3000](http://localhost:3000) y la documentación en [http://localhost:3001/api/docs](http://localhost:3001/api/docs).
La API escucha en todas las interfaces para que el teléfono pueda conectarse; la base de datos solo se accede a través de la API.

### Usuarios demo

En la pantalla de login, además del email y la contraseña, escribe el **Código de firma**: `firma-demo`.

| Rol | Código de firma | Email | Contraseña |
|-----|-----------------|-------|------------|
| Admin | `firma-demo` | `admin@demo.bogados` | `demo1234` |
| Abogado | `firma-demo` | `abogado@demo.bogados` | `demo1234` |
| Cliente | `firma-demo` | `cliente@demo.bogados` | `demo1234` |

## API Nest — endpoints (`/api/v1`)

Los listados paginados aceptan `page` (default 1) y `pageSize` (default 20, máx. 100) y responden:

```json
{ "success": true, "data": { "items": [...], "meta": { "total": 0, "page": 1, "pageSize": 20 } } }
```

| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/auth/login` | Login (`email`, `password`, `tenantSlug` obligatorios) → JWT Bearer. Máx. 10 intentos / 15 min por cuenta (429) |
| GET | `/auth/me` | Usuario actual |
| POST | `/auth/register-client` | Admin/Abogado crea usuario CLIENTE (opcional `caseId`). Sin `password` → invitación por email |
| POST | `/auth/forgot-password` | `tenantSlug` + `email` → enlace de recuperación (1 h). Responde igual exista o no la cuenta |
| GET | `/auth/token-info?token=` | Datos de un enlace de invitación/recuperación vigente |
| POST | `/auth/reset-password` | `token` + `password` (mín. 8) → fija la contraseña e invalida las sesiones abiertas |
| POST | `/users/:id/invite` | Admin reenvía la invitación (enlace de 7 días) |
| GET | `/dashboard/stats` | Conteos tenant-scoped (casos, docs, msgs, roles, tareas) |
| CRUD | `/users` | Usuarios (admin) — listado paginado + filtro `role`/`q`. Crear sin `password` → invitación |
| GET/POST | `/cases` | Listar (paginado, `status`/`q`) / crear casos |
| GET | `/cases/clients/lookup?email=` | Buscar por email exacto; el abogado solo recibe clientes sin casos de otros abogados |
| GET/PATCH/DELETE | `/cases/:id` | Detalle / actualizar / borrar |
| PATCH | `/cases/:id/status` | Transición de estado (+ notificación) |
| PATCH | `/cases/:id/assign` | Asignar abogado (admin) |
| GET/POST | `/cases/:caseId/notes` | Notas (clientes sin internas) |
| GET/POST | `/cases/:caseId/documents` | Listar (paginado) / subir (multipart, máx. 10 MB: pdf, doc(x), xls(x), png, jpg, txt) |
| GET | `/documents/:id/download` | Descarga con ACL |
| GET/POST | `/cases/:caseId/messages` | Mensajes del caso (paginado) |
| GET | `/cases/:caseId/activity` | Timeline / auditoría |
| GET/POST | `/cases/:caseId/tasks` | Tareas del caso |
| GET/POST | `/cases/:caseId/movements` | Movimientos del proceso (el cliente solo ve los explicados, sin el texto procesal) |
| GET | `/tasks` | Listar tareas (admin/abogado) |
| GET | `/tasks/overdue` | Tareas vencidas sin completar |
| POST | `/tasks` | Crear tarea (`caseId` en body) |
| PATCH/DELETE | `/tasks/:id` | Actualizar / eliminar tarea |
| POST | `/portal/case-requests` | Cliente solicita un caso (`title`, `description` ≥ 10, `matterType?`). Máx. 3 abiertas |
| POST | `/cases/:id/decision` | Admin: `aceptar` (+ `lawyerId`, abre el caso) · `aplazar` · `rechazar` (`reason` obligatorio, cierra el caso) |
| GET/PUT | `/lawyers/:id/availability` | Disponibilidad semanal (`{ blocks: [{ weekday, start: "09:00", end: "13:00" }] }`, hora local de la firma). Abogado: solo la suya |
| GET | `/appointments/lawyers` | Abogados con disponibilidad |
| GET | `/appointments/slots?lawyerId=&from=&days=` | Huecos libres (UTC) calculados en el servidor |
| GET/POST | `/appointments` | Listar (por rol) / crear. Cliente: queda `pendiente`, solo en huecos libres, máx. 3 activas. Despacho: `confirmada`. Hueco ocupado → 409 |
| PATCH | `/appointments/:id/status` | `confirmada` · `cancelada` · `completada` (+ `note`). Cliente: solo cancelar las suyas futuras |
| GET | `/notifications` | Notificaciones del usuario (paginado, `unreadOnly`) |
| PATCH | `/notifications/:id/read` | Marcar leída |
| PATCH | `/notifications/read-all` | Marcar todas leídas |
| GET | `/portal/cases` | Portal cliente |
| GET | `/health` · `/health/ready` | Liveness / readiness |
| — | `/api/docs` | Swagger UI |

**ACL:** Cliente no lee notas `isInternal` ni documentos con `sharedWithClient=false`.

Toda escritura y descarga pasa por la API Nest (`NEXT_PUBLIC_API_URL`). Next solo expone `/api/auth/*` (NextAuth); las páginas del servidor leen Prisma directamente para renderizar.

## Estructura del monorepo

```
bogados-/
├── apps/
│   ├── api/                  # NestJS backend dedicado (:3001)
│   │   └── src/
│   │       ├── auth/         # JWT + roles + register-client
│   │       ├── cases/ users/ tenants/
│   │       ├── notes/ documents/ messages/
│   │       ├── tasks/ notifications/ dashboard/
│   │       ├── activity/ clients/ health/
│   │       ├── common/ prisma/ config/ storage/
│   │       ├── main.ts
│   │       └── app.module.ts
│   └── web/                  # Next.js UI (:3000)
│       ├── app/              # páginas + NextAuth
│       ├── components/       # consumen Nest vía nest-api.ts
│       └── lib/
├── packages/shared/          # Constantes de dominio
├── prisma/                   # Esquema + migraciones compartidas
├── uploads/
├── .github/workflows/ci.yml  # Tests + build de API y web en cada push/PR
├── docker-compose.yml
└── package.json
```

## Scripts útiles

```bash
npm run dev          # Next.js en :3000
npm run dev:api      # NestJS en :3001 (watch)
npm run dev:all      # API + web en paralelo (una sola terminal)
npm run build:api    # Compilar API
npm run test:api     # Tests unitarios Jest de la API
npm run lint -w @bogados/api   # ESLint de la API (lint:fix para corregir)
npm run test:web     # Tests unitarios Vitest de la web (sesión, timeline, cliente API, plazos)
npm run test:e2e     # Flujos Playwright contra la web/API reales (requiere Docker Compose y seed)
npm run lint -w @bogados/web   # ESLint de la web (next lint)
npm run db:seed      # Datos demo (incluye tareas y notificaciones)
npm run db:fix-doc-names [-- --apply]   # Corrige nombres de documentos con tildes corrompidas (simula sin --apply)
npm run db:studio    # Prisma Studio
npx prisma migrate dev
docker compose up -d postgres
# Todo en Docker (Postgres + API + web). La API aplica las migraciones al arrancar:
docker compose --profile full up -d --build
# Si tu red bloquea dl-cdn.alpinelinux.org ("unable to select packages"), usa un mirror:
#   PowerShell: $env:ALPINE_MIRROR="https://mirrors.edge.kernel.org/alpine"   · bash: export ALPINE_MIRROR=...
docker compose exec api sh -c "cd /app && node_modules/.bin/tsx prisma/seed.ts"   # opcional: datos demo
```

### Tests end-to-end

Los flujos Playwright recorren la aplicación real: login con y sin código de email, bloqueo tras cinco
contraseñas fallidas, registro y verificación de una firma, reserva de cita, solicitud de caso desde
el portal, registro de una providencia con término (y lo que ve el cliente), anulación de un movimiento
y cierre de sesión en todos los dispositivos. Los códigos y enlaces se leen desde Mailpit mediante su API (`http://localhost:8025/api/v1`).

En local, con Docker disponible:

```bash
docker compose --profile full up -d --build
npm run db:seed
npx playwright install chromium   # solo la primera vez
npm run test:e2e
```

La suite usa la firma `firma-demo`; ejecútala solo contra una base de pruebas o desarrollo. El CI
levanta el perfil completo de Docker Compose, carga el seed y ejecuta estos mismos tests.

## Copias de seguridad

```bash
npm run db:backup     # backups/bogados-AAAAMMDD-HHMMSS.dump + .uploads.tar.gz (se conservan las 14 últimas)
```

- Usa el Postgres de Docker Compose. Con `BACKUP_PG_DUMP=local` usa el `pg_dump` de la máquina y la
  `DATABASE_URL` del `.env`. `BACKUP_DIR` y `BACKUP_KEEP` cambian la carpeta y cuántas se guardan.
- En un servidor, prográmalo a diario (cron: `0 3 * * * cd /ruta/bogados && npm run db:backup`) y
  copia la carpeta `backups/` fuera de esa máquina: contiene datos de clientes.
- Restaurar (sobre una base vacía):

```bash
docker compose exec -T postgres createdb -U bogados bogados_restaurada
docker compose exec -T postgres pg_restore -U bogados --no-owner -d bogados_restaurada < backups/bogados-AAAAMMDD-HHMMSS.dump
tar -xzf backups/bogados-AAAAMMDD-HHMMSS.uploads.tar.gz   # recrea uploads/
```

## Diseño (web)

- **Tema claro / oscuro / sistema** (menú del avatar). Las paletas de Tailwind (`slate`, `brand`, `red`, `emerald`, `amber`, `sky`, `blue`, `violet`) leen variables CSS de `app/globals.css` que cambian con el tema: no hace falta escribir variantes `dark:`.
- Reglas para que el modo oscuro funcione solo:
  - Superficies: `bg-surface` (tarjetas, inputs, menús), nunca `bg-white`. Fondo de página: `bg-canvas`.
  - Azul de marca: `bg-brand-600` para fondos con texto blanco (botones, chips activos) y `text-brand-700` para texto y enlaces. Hover de botones: `hover:bg-brand-800`.
  - Componentes base en `globals.css`: `card`, `btn-primary`, `btn-secondary`, `btn-ghost`, `input`, `label`, `page`, `page-title`, `skeleton`, `material` (barras translúcidas).
- Armazón común (`components/shell/AppShell`): barra lateral en escritorio, pestañas inferiores en móvil. Navegación por rol en `lib/nav.ts`.
- Feedback: confirmaciones con `useToast()` (`components/Toaster`); los errores van junto al campo o acción que los causa.
- Movimiento: respuesta al pulsar (`scale 0.97`), menús que nacen de su disparador, entradas cortas con ease-out. Se respeta `prefers-reduced-motion`, `prefers-reduced-transparency` y `prefers-contrast`.

## Seguridad / permisos

- Toda consulta filtra por `tenantId` del JWT Nest / sesión.
- Login: NextAuth llama a `POST /auth/login` de Nest (la API es la única que valida credenciales) y guarda el JWT en su sesión. El navegador lo obtiene con `getSession()`, así funciona en pestañas nuevas; ante un 401 se cierra la sesión.
- En cada lectura de la sesión web se comprueba que el usuario siga activo y se refresca su rol: desactivar una cuenta corta el acceso al momento.
- **Cliente** solo ve sus casos, notas no internas y documentos compartidos.
- **Abogado** solo gestiona casos donde es el abogado asignado.
- En Nuevo caso y Agenda, el abogado solo ve clientes vinculados a sus casos. La búsqueda exacta no revela clientes asignados a otros abogados; la API también valida el cliente al crear casos y citas.
- **Admin** ve todo el tenant.
- Global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`) + **helmet**.
- No hay secretos en el repositorio: usa `.env` local (ignorado por git).
- El navegador nunca recibe el JWT de la API: las llamadas con sesión pasan por la pasarela `/api/nest/*` del servidor de Next, que lo añade desde la cookie cifrada de NextAuth y exige la cabecera `x-bogados-bff` (protección CSRF). Solo las rutas públicas (recuperar contraseña, registro) van directas a la API.
- Con `NODE_ENV=production` la API no arranca sin `JWT_SECRET`.
- Citas: comprobar hueco y reservar van en una transacción `Serializable` (dos reservas simultáneas → una gana, la otra recibe 409). Los recordatorios los envía la propia API cada 30 min (`@nestjs/schedule`), sin endpoint público; se desactivan con `REMINDERS_ENABLED=false`.
- Enlaces de invitación/recuperación: de un solo uso, con caducidad, y en BD solo se guarda su hash SHA-256. En producción hace falta `SMTP_URL` (sin él no se envían; nunca se escriben en logs).
- `UPLOAD_DIR` relativo se resuelve desde la raíz del monorepo (misma carpeta para la API y el seed).
- Detrás de un proxy con HTTPS (nginx, Caddy…), pon `TRUSTED_PROXY=true` en la web y en la API: así los
  límites por IP y el registro de accesos usan la IP real del visitante y no la del proxy. Sin proxy,
  déjalo vacío (la cabecera `X-Forwarded-For` la escribiría el propio cliente).
- «Cerrar sesión en todos los dispositivos» invalida todos los tokens emitidos hasta ese segundo,
  en la API y en la web.

## Licencia

Privado — uso interno.
