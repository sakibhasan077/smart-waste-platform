import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  Mail,
  Phone,
  ShieldAlert,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
  getOperator,
  OperatorApiError,
  OperatorNotFoundError,
} from "@/lib/services/operator-service";
import type { Operator } from "@/types/operator";
import {
  formatOperatorDateTime,
  getOperatorInitials,
} from "../operator-format";
import { OperatorEditDialog } from "../operator-edit-dialog";
import { OperatorStatusBadge } from "../operator-status-badge";

const loadOperator = async (operatorId: string): Promise<Operator> => {
  try {
    return await getOperator(operatorId);
  } catch (error) {
    if (error instanceof OperatorNotFoundError) {
      notFound();
    }
    if (error instanceof OperatorApiError) {
      if (error.status === 401) {
        redirect("/unauthorized");
      }
      if (error.status === 403) {
        redirect("/forbidden");
      }
    }
    throw error;
  }
};

export default async function OperatorDetailsPage({
  params,
}: {
  params: Promise<{ operatorId: string }>;
}) {
  const { operatorId } = await params;
  const operator = await loadOperator(operatorId);

  return (
    <section className="space-y-6">
      <div>
        <Link
          href="/admin/operators"
          className="inline-flex items-center gap-1.5 rounded-lg text-sm font-medium text-secondary underline-offset-4 hover:text-primary hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to operators
        </Link>
      </div>

      <header className="flex flex-col gap-4 border-b border-border/70 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-4">
          <span
            aria-hidden="true"
            className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 font-heading text-lg font-bold text-primary"
          >
            {getOperatorInitials(operator.name)}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-[0.16em] text-secondary uppercase">
              Operator profile
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {operator.name}
              </h1>
              <OperatorStatusBadge status={operator.status} />
            </div>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Profile and account information for this Operator.
            </p>
          </div>
        </div>

        <OperatorEditDialog
          operator={operator}
          triggerLabel="Edit Operator"
          triggerClassName="h-10 px-4"
        />
      </header>

      {operator.status === "banned" ? (
        <div className="flex items-start gap-3 rounded-2xl border border-destructive/20 bg-destructive/5 px-4 py-3.5 text-sm leading-6">
          <ShieldAlert
            aria-hidden="true"
            className="mt-1 size-4 shrink-0 text-destructive"
          />
          <p>
            <span className="font-semibold text-foreground">
              This Operator account is banned.
            </span>{" "}
            <span className="text-muted-foreground">
              Banned accounts cannot access Operator features.
            </span>
          </p>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm shadow-foreground/5">
        <div className="border-b border-border/70 px-5 py-4 sm:px-6">
          <h2 className="font-heading text-base font-semibold text-foreground">
            Account details
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Contact information and account timestamps for this Operator.
          </p>
        </div>

        <dl className="grid gap-px bg-border/70 sm:grid-cols-2">
          <DetailItem
            label="Full name"
            icon={UserRound}
            className="sm:col-span-2"
          >
            {operator.name}
          </DetailItem>

          <DetailItem label="Email" icon={Mail}>
            <a
              href={`mailto:${operator.email}`}
              className="break-all text-primary underline-offset-4 hover:underline"
            >
              {operator.email}
            </a>
          </DetailItem>

          <DetailItem label="Phone number" icon={Phone}>
            {operator.phoneNumber ? (
              <a
                href={`tel:${operator.phoneNumber}`}
                className="text-primary tabular-nums underline-offset-4 hover:underline"
              >
                {operator.phoneNumber}
              </a>
            ) : (
              <span className="font-normal text-muted-foreground">Not provided</span>
            )}
          </DetailItem>

          <DetailItem label="Role" icon={ShieldCheck}>
            <span className="inline-flex items-center rounded-full bg-secondary/10 px-2.5 py-1 text-xs font-semibold text-secondary">
              Operator
            </span>
          </DetailItem>

          <DetailItem
            label="Account status"
            icon={operator.status === "active" ? ShieldCheck : ShieldAlert}
          >
            <OperatorStatusBadge status={operator.status} />
          </DetailItem>

          <DetailItem label="Created date" icon={CalendarDays}>
            {operator.createdAt ? (
              <time dateTime={operator.createdAt}>
                {formatOperatorDateTime(operator.createdAt)}
              </time>
            ) : (
              "—"
            )}
          </DetailItem>

          <DetailItem label="Updated date" icon={Clock}>
            {operator.updatedAt ? (
              <time dateTime={operator.updatedAt}>
                {formatOperatorDateTime(operator.updatedAt)}
              </time>
            ) : (
              "—"
            )}
          </DetailItem>
        </dl>
      </div>
    </section>
  );
}

function DetailItem({
  label,
  icon: Icon,
  children,
  className = "",
}: {
  label: string;
  icon: LucideIcon;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`bg-card px-5 py-4 sm:px-6 ${className}`}>
      <dt className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        <Icon aria-hidden="true" className="size-4 text-secondary" />
        {label}
      </dt>
      <dd className="mt-2 text-sm leading-6 font-medium break-words text-foreground">
        {children}
      </dd>
    </div>
  );
}
