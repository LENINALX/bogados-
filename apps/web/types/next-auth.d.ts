import { Role } from "@prisma/client";
import "next-auth";
import "next-auth/jwt";

/** revoked: usuario desactivado · expired: el JWT de la API Nest caducó o falta */
type SessionError = "revoked" | "expired";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      role: Role;
      tenantId: string;
    };
    /** El JWT de la API Nest no viaja en la sesión: solo lo usa la pasarela /api/nest del servidor */
    error?: SessionError;
  }

  interface User {
    id: string;
    email: string;
    name: string;
    role: Role;
    tenantId: string;
    accessToken: string;
    /** `iat` del JWT de Nest, en segundos */
    accessTokenIssuedAt: number;
    accessTokenExpires: number;
    /** `jti` del JWT de Nest: si se revoca (cerrar sesión), la sesión web también cae */
    accessTokenId?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: Role;
    tenantId: string;
    accessToken?: string;
    accessTokenIssuedAt?: number;
    accessTokenExpires?: number;
    accessTokenId?: string;
    error?: SessionError;
  }
}
