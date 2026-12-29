import type { OperatorStatus } from "@/types/operator";

export function OperatorStatusBadge({ status }: { status: OperatorStatus }) {
  const isActive = status === "active";

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-semibold ${
        isActive
          ? "bg-primary/10 text-primary"
          : "bg-destructive/10 text-destructive"
      }`}
    >
      <span
        aria-hidden="true"
        className={`size-1.5 rounded-full ${
          isActive ? "bg-primary" : "bg-destructive"
        }`}
      />
      {isActive ? "Active" : "Banned"}
    </span>
  );
}
