import type {
  PaymentStatus,
  RequestStatus,
} from "@/types/collection-request";
import {
  PAYMENT_STATUS_LABELS,
  REQUEST_STATUS_LABELS,
} from "./request-format";

// Darker semantic foregrounds keep >= 4.5:1 contrast on the tinted badges.
const REQUEST_STATUS_STYLES: Record<RequestStatus, string> = {
  REQUESTED: "bg-secondary/10 text-[#365a41]",
  APPROVED: "bg-primary/10 text-primary",
  REJECTED: "bg-destructive/10 text-destructive",
  SCHEDULED: "bg-primary/10 text-primary",
  COLLECTED: "bg-primary/10 text-primary",
  AWAITING_PAYMENT: "bg-warning/10 text-[#8a530a]",
  PAID: "bg-success/10 text-success",
  COMPLETED: "bg-success/10 text-success",
  CANCELLED: "bg-muted text-[#4f5a53]",
};

const PAYMENT_STATUS_STYLES: Record<PaymentStatus, string> = {
  UNPAID: "bg-muted text-[#4f5a53]",
  PENDING: "bg-warning/10 text-[#8a530a]",
  PAID: "bg-success/10 text-success",
  FAILED: "bg-destructive/10 text-destructive",
};

function StatusBadge({
  label,
  className,
}: {
  label: string;
  className: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-semibold ${className}`}
    >
      <span
        aria-hidden="true"
        className="size-1.5 rounded-full bg-current"
      />
      {label}
    </span>
  );
}

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  return (
    <StatusBadge
      label={REQUEST_STATUS_LABELS[status] ?? status}
      className={REQUEST_STATUS_STYLES[status]}
    />
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <StatusBadge
      label={PAYMENT_STATUS_LABELS[status] ?? status}
      className={PAYMENT_STATUS_STYLES[status]}
    />
  );
}
