import type { AdminOptions } from "better-auth/plugins/admin";
import { adminAc, userAc } from "better-auth/plugins/admin/access";

export const adminPluginRoles = {
  admin: adminAc,
  operator: userAc,
  customer: userAc,
} satisfies NonNullable<AdminOptions["roles"]>;

export const adminPluginOptions: AdminOptions = {
  defaultRole: "customer",
  adminRoles: ["admin"],
  roles: adminPluginRoles,
};
