import { PrismaClient, Role } from "@prisma/client";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";

const prisma = new PrismaClient();
const mailpitApi = (process.env.MAILPIT_API_URL ?? "http://localhost:8025/api/v1").replace(/\/$/, "");
let adminEmail: string;
let clientEmail: string;
const password = "demo1234";

let tenantId: string;
let adminId: string;
let clientId: string;
let caseId: string;
// Firmas creadas por el test de registro: se borran al final para no dejar datos en la base
const registeredSlugs: string[] = [];

type MailpitListMessage = {
  ID?: string;
  id?: string;
  Subject?: string;
  subject?: string;
  Created?: string;
  created?: string;
  To?: Array<{ Address?: string; address?: string }>;
  to?: Array<{ Address?: string; address?: string }>;
};

function messageId(message: MailpitListMessage) {
  return message.ID ?? message.id ?? "";
}

function messageCreated(message: MailpitListMessage) {
  return message.Created ?? message.created ?? "";
}

function messageRecipientMatches(message: MailpitListMessage, email: string) {
  const recipients = message.To ?? message.to ?? [];
  return recipients.some((recipient) => (recipient.Address ?? recipient.address ?? "").toLowerCase() === email);
}

async function waitForEmail(
  api: APIRequestContext,
  recipient: string,
  subject: string,
  sentAfter: number,
) {
  let email: { text: string; html: string } | null = null;
  await expect
    .poll(
      async () => {
        const response = await api.get(`${mailpitApi}/messages?limit=50`);
        expect(response.ok(), "Mailpit debe responder a su API de mensajes").toBeTruthy();
        const result = (await response.json()) as { messages?: MailpitListMessage[] };
        const candidate = (result.messages ?? []).find((message) => {
          const created = Date.parse(messageCreated(message));
          return (
            (message.Subject ?? message.subject ?? "").includes(subject) &&
            messageRecipientMatches(message, recipient) &&
            Number.isFinite(created) &&
            created >= sentAfter
          );
        });
        if (!candidate) return false;

        const detailResponse = await api.get(`${mailpitApi}/message/${encodeURIComponent(messageId(candidate))}`);
        expect(detailResponse.ok(), "Mailpit debe devolver el mensaje solicitado").toBeTruthy();
        const detail = (await detailResponse.json()) as Record<string, unknown>;
        email = {
          text: typeof detail.Text === "string" ? detail.Text : typeof detail.text === "string" ? detail.text : "",
          html: typeof detail.HTML === "string" ? detail.HTML : typeof detail.html === "string" ? detail.html : "",
        };
        return Boolean(email.text || email.html);
      },
      { timeout: 30_000, intervals: [250, 500, 1_000] },
    )
    .toBeTruthy();

  if (!email) throw new Error(`Mailpit no entregó "${subject}" a ${recipient}`);
  return email;
}

async function login(page: Page, email: string, rolePath: "/dashboard" | "/portal") {
  await page.goto("/login?firma=firma-demo");
  await page.getByLabel("Código de firma").fill("firma-demo");
  await page.getByLabel("Email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL(new RegExp(`${rolePath.replace("/", "\\/")}(?:\\?|$)`));
}

async function setAdminTwoFactor(enabled: boolean) {
  await prisma.$transaction([
    prisma.loginChallenge.deleteMany({ where: { userId: adminId } }),
    prisma.loginEvent.deleteMany({ where: { tenantId, email: adminEmail } }),
    prisma.user.update({ where: { id: adminId }, data: { twoFactorEnabled: enabled } }),
  ]);
}

test.describe("flujos E2E de Bogados", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    const tenant = await prisma.tenant.findUnique({ where: { slug: "firma-demo" } });
    if (!tenant) throw new Error("Falta la firma de demo. Ejecuta las migraciones y npm run db:seed antes de npm run test:e2e.");
    tenantId = tenant.id;
    const suffix = randomUUID().replace(/-/g, "");
    adminEmail = `e2e-admin-${suffix}@bogados.test`;
    clientEmail = `e2e-client-${suffix}@bogados.test`;
    const passwordHash = await bcrypt.hash(password, 10);
    const [admin, client] = await prisma.$transaction([
      prisma.user.create({
        data: { tenantId, email: adminEmail, name: "Admin E2E", role: Role.ADMIN, passwordHash },
      }),
      prisma.user.create({
        data: { tenantId, email: clientEmail, name: "Cliente E2E", role: Role.CLIENTE, passwordHash },
      }),
    ]);
    adminId = admin.id;
    clientId = client.id;
    // Caso propio del test (se borra en afterAll con los demás casos del cliente E2E)
    const kase = await prisma.case.create({
      data: {
        tenantId,
        title: `Caso E2E ${suffix.slice(0, 8)}`,
        clientId,
        lawyerId: adminId,
        status: "abierto",
        processNumber: "09332-2026-00001",
      },
    });
    caseId = kase.id;

    await setAdminTwoFactor(false);
    await prisma.appointment.deleteMany({
      where: { tenantId, reason: { startsWith: "E2E appointment:" } },
    });
    await prisma.case.updateMany({
      where: {
        tenantId,
        description: { startsWith: "E2E case request:" },
        requestState: { in: ["pendiente", "aplazada"] },
      },
      data: { requestState: "rechazada", status: "cerrado", closedAt: new Date() },
    });
  });

  test.afterAll(async () => {
    if (registeredSlugs.length) {
      await prisma.tenant.deleteMany({ where: { slug: { in: registeredSlugs } } });
    }
    if (adminId) {
      await setAdminTwoFactor(false);
      // Las solicitudes del cliente quedarían huérfanas (clientId → NULL) al borrar al usuario
      await prisma.case.deleteMany({ where: { tenantId, clientId } });
      await prisma.user.deleteMany({ where: { id: { in: [adminId, clientId] } } });
    }
    await prisma.$disconnect();
  });

  test("inicia sesión con contraseña sin pedir código por email", async ({ page }) => {
    await login(page, adminEmail, "/dashboard");
    await expect(page.getByRole("heading", { name: "Panel de la firma" })).toBeVisible();
  });

  test("inicia sesión y verifica el código recibido en Mailpit", async ({ page, request }) => {
    await setAdminTwoFactor(true);
    const sentAfter = Date.now();
    try {
      await page.goto("/login?firma=firma-demo");
      await page.getByLabel("Código de firma").fill("firma-demo");
      await page.getByLabel("Email").fill(adminEmail);
      await page.locator("#password").fill(password);
      await page.getByRole("button", { name: "Iniciar sesión" }).click();
      await expect(page.getByRole("heading", { name: "Verifica que eres tú" })).toBeVisible();

      const email = await waitForEmail(request, adminEmail, "Tu código de acceso", sentAfter);
      const codeMatch = `${email.text}\n${email.html}`.match(/(\d{3})\s+(\d{3})/);
      expect(codeMatch, "El correo debe incluir el código de seis dígitos").not.toBeNull();
      await page.getByLabel("Dígito 1 de 6").fill(`${codeMatch![1]}${codeMatch![2]}`);
      await expect(page).toHaveURL(/\/dashboard(?:\?|$)/);
    } finally {
      await setAdminTwoFactor(false);
    }
  });

  test("bloquea el acceso después de cinco contraseñas incorrectas", async ({ page }) => {
    await setAdminTwoFactor(false);
    await page.goto("/login?firma=firma-demo");
    await page.getByLabel("Código de firma").fill("firma-demo");
    await page.getByLabel("Email").fill(adminEmail);

    for (let attempt = 0; attempt < 5; attempt++) {
      await page.locator("#password").fill(`incorrecta-${attempt}`);
      await page.getByRole("button", { name: "Iniciar sesión" }).click();
      await expect(page.getByText(/el código de firma, el email o la contraseña no son correctos/i)).toBeVisible();
    }

    await expect(page.getByText(/cuenta queda bloqueada 15 minutos/i)).toBeVisible();
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: "Iniciar sesión" }).click();
    await expect(page.getByText(/demasiados intentos con esta cuenta/i)).toBeVisible();
  });

  test("registra una firma y la activa desde el enlace enviado por email", async ({ page, request }) => {
    const suffix = randomUUID().replace(/-/g, "").slice(0, 10);
    const firmName = `Firma E2E ${suffix}`;
    const email = `admin-${suffix}@bogados.test`;
    const sentAfter = Date.now();
    registeredSlugs.push(`firma-e2e-${suffix}`);

    await page.goto("/registro");
    await page.getByLabel("Nombre de la firma").fill(firmName);
    await page.getByLabel("Nombre y apellido").fill("Administradora E2E");
    await page.getByLabel("Email").fill(email);
    await page.locator("#password").fill("ClaveE2Esegura2026");
    await expect(page.getByText(/Disponible · tu equipo lo usará para entrar/)).toBeVisible();
    await page.getByRole("button", { name: "Crear mi despacho" }).click();
    await expect(page.getByRole("heading", { name: "Revisa tu correo" })).toBeVisible();

    const emailMessage = await waitForEmail(request, email, "Confirma tu email", sentAfter);
    const link = `${emailMessage.text}\n${emailMessage.html}`
      .match(/https?:\/\/[^\s<>"']+/g)
      ?.find((candidate) => candidate.includes("/verificar?token="));
    expect(link, "El email debe contener el enlace de confirmación").toBeTruthy();
    const verificationUrl = new URL(link!);
    await page.goto(`${verificationUrl.pathname}${verificationUrl.search}`);
    await expect(page).toHaveURL(/\/login\?.*ok=verified/);

    const registeredTenant = await prisma.tenant.findUniqueOrThrow({ where: { slug: `firma-e2e-${suffix}` } });
    const user = await prisma.user.findUnique({
      where: { tenantId_email: { tenantId: registeredTenant.id, email } },
      select: { emailVerified: true },
    });
    expect(user?.emailVerified).toBe(true);
  });

  test("permite que el cliente solicite una cita en un horario disponible", async ({ page }) => {
    const reason = `E2E appointment: ${randomUUID()}`;
    await login(page, clientEmail, "/portal");
    await page.goto("/portal/citas");
    await page.getByLabel("Abogado").selectOption({ label: "Luis Abogado" });

    // El día ya viene elegido; el primer hueco libre está en el grupo «Hora del …»
    const slot = page.getByRole("radiogroup", { name: /^Hora del/ }).getByRole("radio").first();
    await expect(slot).toBeVisible();
    await slot.click();
    await page.getByLabel("Motivo (opcional)").fill(reason);
    await page.getByRole("button", { name: "Pedir cita" }).click();
    await expect(page.getByText(/cita solicitada/i)).toBeVisible();

    await expect
      .poll(() => prisma.appointment.count({ where: { tenantId, clientId, reason, status: "pendiente" } }))
      .toBe(1);
  });

  test("permite que el cliente envíe una solicitud de caso desde el portal", async ({ page }) => {
    const reference = randomUUID();
    const title = `Consulta E2E ${reference.slice(0, 8)}`;
    const description = `E2E case request: ${reference}. Necesito asesoría para revisar un contrato laboral y los pagos pendientes.`;

    await login(page, clientEmail, "/portal");
    await page.goto("/portal/solicitar");
    await page.getByLabel("Título").fill(title);
    await page.getByLabel("Materia (opcional)").selectOption("Laboral");
    await page.getByLabel("¿Qué ocurrió?").fill(description);
    await page.getByRole("button", { name: "Enviar solicitud" }).click();
    await expect(page).toHaveURL(/\/portal\/casos\/[^/]+$/);

    const created = await prisma.case.findFirst({
      where: { tenantId, clientId, title, description, requestState: "pendiente" },
      select: { id: true },
    });
    expect(created).not.toBeNull();
  });

  test("registra una providencia con término y el cliente ve solo la explicación", async ({ page, browser }) => {
    await setAdminTwoFactor(false); // borra los intentos fallidos del test de bloqueo
    const summary = `El juez pidió aclarar la demanda; lo haremos esta semana. ${randomUUID().slice(0, 6)}`;
    await login(page, adminEmail, "/dashboard");
    await page.goto(`/casos/${caseId}`);
    const mv = page.getByRole("region", { name: "Movimientos del proceso" });
    await mv.getByRole("button", { name: "Registrar movimiento" }).click();
    await mv
      .getByLabel("Texto de la providencia")
      .fill("PROVIDENCIA. Agréguese el escrito. Se concede a la parte actora el término de tres (3) días para que aclare la demanda.");
    // El término se detecta en el texto y se propone solo
    await expect(mv.getByText("Encontrado en el texto: 3 días")).toBeVisible();
    await expect(mv.getByLabel("Días hábiles")).toHaveValue("3");
    await mv.getByLabel("Qué hay que hacer").fill("Aclarar la demanda");
    await mv.getByLabel(/^Explicárselo a/).check();
    await mv.getByLabel("Explicación para el cliente").fill(summary);
    await mv.getByLabel("Avisarle también por email").uncheck();
    await mv.getByRole("button", { name: "Registrar y crear el término" }).click();

    await expect
      .poll(() => prisma.processMovement.count({ where: { caseId, clientSummary: summary, taskId: { not: null } } }))
      .toBe(1);
    await expect(mv.getByRole("button", { name: /^Anular providencia del/ })).toBeVisible();

    // El cliente ve la explicación en su portal, nunca el texto procesal
    const clientContext = await browser.newContext();
    const clientPage = await clientContext.newPage();
    try {
      await login(clientPage, clientEmail, "/portal");
      await clientPage.goto(`/portal/casos/${caseId}`);
      await expect(clientPage.getByText(summary).first()).toBeVisible();
      await expect(clientPage.getByText(/Agréguese el escrito/)).toHaveCount(0);
    } finally {
      await clientContext.close();
    }
  });

  test("anula un movimiento con su motivo y borra su término pendiente", async ({ page }) => {
    await login(page, adminEmail, "/dashboard");
    await page.goto(`/casos/${caseId}`);
    const mv = page.getByRole("region", { name: "Movimientos del proceso" });
    await mv.getByRole("button", { name: /^Anular providencia del/ }).click();
    await mv.getByLabel("¿Por qué se anula? Queda registrado.").fill("Registrado en el caso equivocado");
    await mv.getByLabel(/^Borrar también su término pendiente/).check();
    await mv.getByRole("button", { name: "Anular movimiento" }).click();

    await expect(mv.getByText("Anulado", { exact: true })).toBeVisible();
    await expect
      .poll(async () => {
        const m = await prisma.processMovement.findFirst({ where: { caseId }, select: { voidedAt: true, taskId: true } });
        return Boolean(m?.voidedAt) && m?.taskId === null;
      })
      .toBe(true);
    expect(await prisma.caseTask.count({ where: { caseId, title: "Aclarar la demanda" } })).toBe(0);
  });

  test("cierra la sesión en todos los dispositivos", async ({ browser }) => {
    const [first, second] = [await browser.newContext(), await browser.newContext()];
    try {
      const [pageA, pageB] = [await first.newPage(), await second.newPage()];
      await login(pageA, adminEmail, "/dashboard");
      await login(pageB, adminEmail, "/dashboard");

      await pageA.goto("/cuenta/seguridad");
      await pageA.getByRole("button", { name: "Cerrar sesión en todos los dispositivos" }).click();
      await pageA.getByRole("button", { name: "Sí, cerrar todas" }).click();
      await expect(pageA).toHaveURL(/\/login\?.*ok=sessions-closed/);

      // La otra sesión (otro navegador) también queda fuera
      await pageB.goto("/dashboard");
      await expect(pageB).toHaveURL(/\/login/);
    } finally {
      await Promise.all([first.close(), second.close()]);
    }
  });
});
