import type { AdminOptions } from "better-auth/plugins/admin";
import { adminAc, userAc } from "better-auth/plugins/admin/access";

export const adminPluginOptions: AdminOptions = {
  defaultRole: "customer",
  adminRoles: ["admin"],
  roles: {
    admin: adminAc,
    operator: userAc,
    customer: userAc,
  },
};
