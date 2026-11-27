import "server-only";

export const ADMIN_USER_ROLES = ["super_admin", "admin"] as const;

export type AdminRole = (typeof ADMIN_USER_ROLES)[number];

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
}

export interface AdminUserRecord extends AdminUser {
  passwordHash: string;
}
