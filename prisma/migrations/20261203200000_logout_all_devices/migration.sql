-- «Cerrar sesión en todos los dispositivos»: los JWT emitidos antes de esta fecha dejan de valer
ALTER TABLE "User" ADD COLUMN "sessionsRevokedAt" TIMESTAMP(3);
