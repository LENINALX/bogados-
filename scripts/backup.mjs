// Copia de seguridad de Bogados: base de datos (pg_dump, formato custom) + archivos subidos.
// Uso: npm run db:backup                 → backups/bogados-AAAAMMDD-HHMMSS.{dump,uploads.tar.gz}
//      BACKUP_DIR=/ruta BACKUP_KEEP=30 npm run db:backup
// Por defecto usa el Postgres de Docker Compose (servicio «postgres»). Con BACKUP_PG_DUMP=local usa
// el pg_dump instalado en la máquina y la DATABASE_URL del .env.
// Restaurar: ver «Copias de seguridad» en el README.
import { spawn } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.resolve(root, process.env.BACKUP_DIR || "backups");
const keep = Math.max(1, Number(process.env.BACKUP_KEEP) || 14);
const uploadDir = path.resolve(root, process.env.UPLOAD_DIR || "uploads");
const stamp = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
const base = path.join(outDir, `bogados-${stamp}`);

mkdirSync(outDir, { recursive: true });

/** Ejecuta un comando y vuelca su salida estándar a un archivo. */
function toFile(cmd, args, file, env) {
  return new Promise((resolve, reject) => {
    const out = createWriteStream(file);
    const child = spawn(cmd, args, { cwd: root, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "inherit"] });
    child.stdout.pipe(out);
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? out.close(resolve) : reject(new Error(`${cmd} terminó con código ${code}`))));
  });
}

function run(cmd, args, cwd = root) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, stdio: "inherit" });
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} terminó con código ${code}`))));
  });
}

async function dumpDatabase(file) {
  if (process.env.BACKUP_PG_DUMP === "local") {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("Falta DATABASE_URL (cárgala desde el .env)");
    // La contraseña va por variable de entorno, no en la línea de comandos (se vería en la lista de procesos)
    const u = new URL(url);
    await toFile(
      "pg_dump",
      ["-Fc", "--no-owner", "-h", u.hostname, "-p", u.port || "5432", "-U", decodeURIComponent(u.username), u.pathname.slice(1)],
      file,
      { PGPASSWORD: decodeURIComponent(u.password) },
    );
  } else {
    await toFile("docker", ["compose", "exec", "-T", "postgres", "pg_dump", "-Fc", "--no-owner", "-U", "bogados", "bogados"], file);
  }
}

/** Borra las copias más antiguas y deja las `keep` últimas. */
function prune() {
  const sets = readdirSync(outDir)
    .filter((f) => /^bogados-\d{8}-\d{6}\.dump$/.test(f))
    .sort()
    .reverse();
  for (const old of sets.slice(keep)) {
    const prefix = old.replace(/\.dump$/, "");
    for (const f of readdirSync(outDir)) if (f.startsWith(prefix)) rmSync(path.join(outDir, f));
  }
}

const size = (f) => `${(statSync(f).size / 1024).toFixed(0)} KB`;

try {
  const dump = `${base}.dump`;
  await dumpDatabase(dump);
  if (statSync(dump).size === 0) throw new Error("pg_dump no devolvió datos");
  console.log(`Base de datos → ${path.relative(root, dump)} (${size(dump)})`);

  if (existsSync(uploadDir)) {
    const tarFile = `${base}.uploads.tar.gz`;
    // tar viene con Windows 10+, macOS y Linux. Rutas relativas y con «/»: el tar de GNU (Git Bash)
    // leería «C:\…» como un servidor remoto
    const posix = (p) => p.split(path.sep).join("/");
    const parent = path.dirname(uploadDir);
    await run("tar", ["-czf", posix(path.relative(parent, tarFile)), path.basename(uploadDir)], parent);
    console.log(`Archivos subidos → ${path.relative(root, tarFile)} (${size(tarFile)})`);
  } else {
    console.log(`Sin carpeta de archivos (${uploadDir}): solo se copió la base de datos`);
  }
  prune();
  console.log(`Listo. Se conservan como máximo ${keep} copias en ${path.relative(root, outDir) || "."}`);
} catch (err) {
  for (const f of [`${base}.dump`, `${base}.uploads.tar.gz`]) if (existsSync(f)) rmSync(f);
  console.error(`No se pudo hacer la copia: ${err.message}`);
  process.exitCode = 1;
}
