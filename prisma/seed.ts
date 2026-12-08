import "dotenv/config";
import { PrismaClient, Role, CaseStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { promises as fs } from "fs";
import path from "path";
import {
  addDaysYmd,
  localYmd,
  weekdayOfYmd,
  zonedToUtc,
} from "../apps/api/src/appointments/time";
import { ecuadorNationalHolidays } from "../apps/api/src/terms/business-days";

const prisma = new PrismaClient();

async function main() {
  // Crea cuentas con contraseña conocida (demo1234) y borra la firma «firma-demo»: nunca en producción
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_SEED !== "1") {
    throw new Error("El seed crea cuentas demo con contraseña conocida: no se ejecuta con NODE_ENV=production (usa ALLOW_SEED=1 si de verdad es una instalación de demostración).");
  }
  const passwordHash = await bcrypt.hash("demo1234", 10);

  // Limpieza idempotente del tenant demo
  const existing = await prisma.tenant.findUnique({ where: { slug: "firma-demo" } });
  if (existing) {
    await prisma.notification.deleteMany({
      where: { user: { tenantId: existing.id } },
    });
    // Antes que tareas y usuarios: el movimiento apunta a su autor y a su término
    await prisma.processMovement.deleteMany({ where: { tenantId: existing.id } });
    await prisma.caseTask.deleteMany({ where: { tenantId: existing.id } });
    await prisma.activityEvent.deleteMany({ where: { tenantId: existing.id } });
    await prisma.message.deleteMany({ where: { tenantId: existing.id } });
    await prisma.caseNote.deleteMany({ where: { tenantId: existing.id } });
    await prisma.document.deleteMany({ where: { tenantId: existing.id } });
    await prisma.case.deleteMany({ where: { tenantId: existing.id } });
    await prisma.user.deleteMany({ where: { tenantId: existing.id } });
    await prisma.tenant.delete({ where: { id: existing.id } });
  }

  const tenant = await prisma.tenant.create({
    data: {
      name: "Firma Demo Abogados",
      slug: "firma-demo",
    },
  });

  // Feriados nacionales de este año y el siguiente, como al registrar una firma (sin ellos el cálculo
  // de términos avisa de que faltan)
  const thisYear = Number(localYmd(new Date(), tenant.timezone).slice(0, 4));
  await prisma.holiday.createMany({
    data: [thisYear, thisYear + 1].flatMap((y) =>
      ecuadorNationalHolidays(y).map((h) => ({ tenantId: tenant.id, date: new Date(`${h.date}T00:00:00.000Z`), name: h.name })),
    ),
    skipDuplicates: true,
  });

  const admin = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      email: "admin@demo.bogados",
      name: "Ana Administradora",
      role: Role.ADMIN,
      passwordHash,
    },
  });

  const lawyer = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      email: "abogado@demo.bogados",
      name: "Luis Abogado",
      role: Role.ABOGADO,
      passwordHash,
    },
  });

  const client = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      email: "cliente@demo.bogados",
      name: "Carla Cliente",
      role: Role.CLIENTE,
      passwordHash,
    },
  });

  const case1 = await prisma.case.create({
    data: {
      tenantId: tenant.id,
      title: "Demanda laboral — despido injustificado",
      description:
        "Asesoría y representación por despido sin causa justificada. Reclamo de indemnización y liquidación.",
      matterType: "Laboral",
      processNumber: "13284-2026-00123",
      status: CaseStatus.abierto,
      lawyerId: lawyer.id,
      clientId: client.id,
    },
  });

  const case2 = await prisma.case.create({
    data: {
      tenantId: tenant.id,
      title: "Consulta societaria — constitución SRL",
      description: "Acompañamiento en constitución de sociedad de responsabilidad limitada.",
      matterType: "Societario",
      status: CaseStatus.intake,
      lawyerId: lawyer.id,
      clientId: client.id,
    },
  });

  await prisma.case.create({
    data: {
      tenantId: tenant.id,
      title: "Contrato de arrendamiento comercial",
      description: "Revisión y negociación de cláusulas de arrendamiento de local.",
      matterType: "Civil",
      status: CaseStatus.en_pausa,
      lawyerId: lawyer.id,
      clientId: client.id,
    },
  });

  await prisma.caseNote.createMany({
    data: [
      {
        tenantId: tenant.id,
        caseId: case1.id,
        authorId: lawyer.id,
        body: "Se presentó la demanda ante el inspector de trabajo. Esperando citación.",
        isInternal: false,
      },
      {
        tenantId: tenant.id,
        caseId: case1.id,
        authorId: lawyer.id,
        body: "Estrategia interna: valorar conciliación si ofrecen al menos 60% de la liquidación.",
        isInternal: true,
      },
      {
        tenantId: tenant.id,
        caseId: case2.id,
        authorId: admin.id,
        body: "Pendiente recibir documentos de identidad de los socios.",
        isInternal: false,
      },
    ],
  });

  await prisma.message.createMany({
    data: [
      {
        tenantId: tenant.id,
        caseId: case1.id,
        senderId: lawyer.id,
        body: "Hola Carla, ya presentamos la demanda. Te avisaré cuando fijemos fecha de audiencia.",
      },
      {
        tenantId: tenant.id,
        caseId: case1.id,
        senderId: client.id,
        body: "Gracias Luis. ¿Necesitas algún documento adicional de mi parte?",
      },
    ],
  });

  // Documento demo (texto) compartido + uno interno
  const uploadRoot = process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads");
  const dir = path.join(uploadRoot, tenant.id, case1.id);
  await fs.mkdir(dir, { recursive: true });

  const sharedPath = path.join(dir, "carta-demanda.txt");
  await fs.writeFile(
    sharedPath,
    "Documento demo: resumen de la demanda laboral para el cliente.\n",
    "utf8"
  );
  const internalPath = path.join(dir, "notas-estrategia.txt");
  await fs.writeFile(
    internalPath,
    "Documento interno: no compartir con el cliente.\n",
    "utf8"
  );

  await prisma.document.createMany({
    data: [
      {
        tenantId: tenant.id,
        caseId: case1.id,
        fileName: "carta-demanda.txt",
        mimeType: "text/plain",
        sizeBytes: 64,
        storagePath: path.join(tenant.id, case1.id, "carta-demanda.txt"),
        sharedWithClient: true,
        uploadedById: lawyer.id,
      },
      {
        tenantId: tenant.id,
        caseId: case1.id,
        fileName: "notas-estrategia.txt",
        mimeType: "text/plain",
        sizeBytes: 48,
        storagePath: path.join(tenant.id, case1.id, "notas-estrategia.txt"),
        sharedWithClient: false,
        uploadedById: lawyer.id,
      },
    ],
  });

  // Tareas / plazos demo
  const now = new Date();
  const overdue = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
  const soon = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);
  const later = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

  await prisma.caseTask.createMany({
    data: [
      {
        tenantId: tenant.id,
        caseId: case1.id,
        title: "Preparar escrito de réplica",
        dueAt: overdue,
        done: false,
        assigneeId: lawyer.id,
      },
      {
        tenantId: tenant.id,
        caseId: case1.id,
        title: "Confirmar audiencia con cliente",
        dueAt: soon,
        done: false,
        assigneeId: lawyer.id,
      },
      {
        tenantId: tenant.id,
        caseId: case2.id,
        title: "Recibir cédulas de socios",
        dueAt: later,
        done: false,
        assigneeId: admin.id,
      },
      {
        tenantId: tenant.id,
        caseId: case2.id,
        title: "Borrador de estatutos",
        dueAt: soon,
        done: true,
        assigneeId: lawyer.id,
      },
    ],
  });

  // Movimiento del proceso demo: providencia explicada al cliente (se ve en su portal)
  const notifiedOn = addDaysYmd(localYmd(now, tenant.timezone), -2);
  const movement = await prisma.processMovement.create({
    data: {
      tenantId: tenant.id,
      caseId: case1.id,
      authorId: lawyer.id,
      kind: "providencia",
      notifiedOn: new Date(`${notifiedOn}T00:00:00.000Z`),
      text:
        "PROVIDENCIA. Agréguese al proceso el escrito de contestación a la demanda presentado por la parte demandada. " +
        "Por haberse anunciado prueba documental, córrase traslado a la parte actora por el término de cinco (5) días.",
      clientSummary:
        "La empresa contestó la demanda. Tenemos unos días para revisar sus pruebas y responder; ya estamos en ello.",
    },
  });
  await prisma.activityEvent.create({
    data: {
      tenantId: tenant.id,
      caseId: case1.id,
      actorId: lawyer.id,
      type: "MOVEMENT_ADDED",
      summary: `Providencia notificada el ${new Date(`${notifiedOn}T12:00:00Z`).toLocaleDateString("es-EC", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}`,
      meta: {
        movementId: movement.id,
        kind: "providencia",
        notifiedOn,
        sharedWithClient: true,
        message: movement.clientSummary,
      },
    },
  });

  // Notificaciones demo
  await prisma.notification.createMany({
    data: [
      {
        userId: lawyer.id,
        title: "Tarea vencida",
        body: 'La tarea "Preparar escrito de réplica" está vencida.',
        read: false,
        meta: { type: "TASK_OVERDUE", caseId: case1.id },
      },
      {
        userId: client.id,
        title: "Nuevo mensaje",
        body: "Luis Abogado: Hola Carla, ya presentamos la demanda...",
        read: false,
        meta: { type: "NEW_MESSAGE", caseId: case1.id },
      },
      {
        userId: client.id,
        title: "Documento compartido",
        body: 'Se compartió "carta-demanda.txt" en tu caso laboral.',
        read: true,
        meta: { type: "DOC_SHARED", caseId: case1.id },
      },
      {
        userId: admin.id,
        title: "Bienvenida",
        body: "Panel de administración listo. Revisa el dashboard de la firma.",
        read: false,
        meta: { type: "SYSTEM" },
      },
    ],
  });

  // Agenda demo: disponibilidad semanal (hora local de la firma) y dos citas
  const hm = (h: number, m = 0) => h * 60 + m;
  await prisma.availability.createMany({
    data: [
      // Abogado: lunes a viernes, mañana y tarde
      ...[1, 2, 3, 4, 5].flatMap((weekday) => [
        { tenantId: tenant.id, lawyerId: lawyer.id, weekday, startMin: hm(9), endMin: hm(13) },
        { tenantId: tenant.id, lawyerId: lawyer.id, weekday, startMin: hm(15), endMin: hm(18) },
      ]),
      // Admin: martes y jueves por la mañana
      ...[2, 4].map((weekday) => ({
        tenantId: tenant.id,
        lawyerId: admin.id,
        weekday,
        startMin: hm(9),
        endMin: hm(12),
      })),
    ],
  });

  // Próximo lunes (hora de la firma): una cita confirmada y una solicitud pendiente
  let monday = addDaysYmd(localYmd(now, tenant.timezone), 1);
  while (weekdayOfYmd(monday) !== 1) monday = addDaysYmd(monday, 1);
  const at = (minutes: number) => zonedToUtc(monday, minutes, tenant.timezone);
  await prisma.appointment.createMany({
    data: [
      {
        tenantId: tenant.id,
        lawyerId: lawyer.id,
        clientId: client.id,
        caseId: case1.id,
        startsAt: at(hm(10)),
        endsAt: at(hm(11)),
        status: "confirmada",
        reason: "Revisar la contestación de la demanda",
        createdById: lawyer.id,
      },
      {
        tenantId: tenant.id,
        lawyerId: lawyer.id,
        clientId: client.id,
        startsAt: at(hm(16)),
        endsAt: at(hm(17)),
        status: "pendiente",
        reason: "Consulta sobre la liquidación",
        createdById: client.id,
      },
    ],
  });

  console.log("✅ Seed OK");
  console.log("  Tenant:", tenant.slug);
  console.log("  Admin:   admin@demo.bogados / demo1234");
  console.log("  Abogado: abogado@demo.bogados / demo1234");
  console.log("  Cliente: cliente@demo.bogados / demo1234");
  console.log("  Casos:", 3);
  console.log("  Tareas:", 4);
  console.log("  Notificaciones:", 4);
  console.log("  Citas:", 2, `(lunes ${monday})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
