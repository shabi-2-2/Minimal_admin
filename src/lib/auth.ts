import "server-only";

export const SESSION_COOKIE_NAME = "eclipse_admin_session";

export interface SessionPayload {
  sub: string;
  email: string;
  role: string;
  iat?: number;
  exp?: number;
}

export interface AuthSession {
  userId: string;
  email: string;
  role: string;
}
