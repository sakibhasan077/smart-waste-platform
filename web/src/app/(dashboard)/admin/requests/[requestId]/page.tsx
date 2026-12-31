import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  ClipboardList,
  Clock,
  Coins,
  FileText,
  Mail,
  MapPin,
  Package,
  Phone,
  ReceiptText,
  UserRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
  CollectionRequestApiError,
  CollectionRequestNotFoundError,
  getAdminCollectionRequest,
} from "@/lib/services/collection-request-service";
import type { CollectionRequest } from "@/types/collection-request";
import {
  formatBdt,
  formatLineSubtotal,
  formatPickupDate,
  formatRequestDateTime,
  getTimeSlotLabel,
} from "../request-format";
import {
  PaymentStatusBadge,
  RequestStatusBadge,
} from "../request-status-badge";
import { RequestItemImage } from "./request-item-image";
import { ApproveAssignOperator } from "./approve-assign-operator";
import { RejectRequest } from "./reject-request";
import { ReassignOperator } from "./reassign-operator";

const loadCollectionRequest = async (
  requestId: string,
): Promise<CollectionRequest> => {
  try {
    return await getAdminCollectionRequest(requestId);
  } catch (error) {
    if (error instanceof CollectionRequestNotFoundError) {
      notFound();
    }
    if (error instanceof CollectionRequestApiError) {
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

export default async function CollectionRequestDetailsPage({
  params,
}: {
  params: Promise<{ requestId: string }>;
}) {
  const { requestId } = await params;
  const request = await loadCollectionRequest(requestId);
  const instructions = request.additionalInstructions?.trim();
  const hasPhone = Boolean(request.customerSnapshot.phoneNumber?.trim());
  const createdAt = formatRequestDateTime(request.createdAt);
  const updatedAt = formatRequestDateTime(request.updatedAt);
  const assignedOperatorId = request.operatorId ?? null;
  const canApproveAndAssign = request.requestStatus === "REQUESTED";
  const canReassign =
    (request.requestStatus === "APPROVED" ||
      request.requestStatus === "SCHEDULED") &&
    !request.collectionStartedAt &&
    Boolean(assignedOperatorId);
  const assignmentHistory = request.assignmentHistory ?? [];
  const latestAssignment = assignmentHistory[assignmentHistory.length - 1];

  return (
    <section className="space-y-6">
      <div>
        <Link
          href="/admin/requests"
          className="inline-flex items-center gap-1.5 rounded-lg text-sm font-medium text-secondary underline-offset-4 hover:text-primary hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to Collection Requests
        </Link>
      </div>

      <header className="flex flex-col gap-4 border-b border-border/70 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-[0.16em] text-secondary uppercase">
            Request details
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-3xl">
              {request.requestNumber}
            </h1>
            <RequestStatusBadge status={request.requestStatus} />
            <PaymentStatusBadge status={request.paymentStatus} />
          </div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Submitted pickup details and waste items for{" "}
            <span className="font-medium text-foreground">
              {request.customerSnapshot.name}
            </span>
            .
          </p>
        </div>
      </header>

      {canApproveAndAssign ? (
        <div className="grid gap-6 xl:grid-cols-2">
          <ApproveAssignOperator
            requestId={request._id}
            requestNumber={request.requestNumber}
          />
          <RejectRequest
            requestId={request._id}
            requestNumber={request.requestNumber}
          />
        </div>
      ) : null}

      {canReassign && assignedOperatorId ? (
        <div className="max-w-3xl">
          <ReassignOperator
            requestId={request._id}
            requestNumber={request.requestNumber}
            currentOperatorId={assignedOperatorId}
          />
        </div>
      ) : null}

      {assignedOperatorId || request.rejection || request.collectionStartedAt || assignmentHistory.length > 0 ? (
        <DetailSection
          title="Assignment &amp; Lifecycle"
          description="Current assignment and lifecycle details for this request."
          icon={UserRound}
        >
          <dl className="grid gap-px bg-border/70 sm:grid-cols-2">
            <DetailItem label="Assigned Operator ID" icon={UserRound}>
              {assignedOperatorId ? (
                <span className="font-mono text-xs break-all sm:text-sm">{assignedOperatorId}</span>
              ) : (
                <span className="font-normal text-muted-foreground">Not assigned</span>
              )}
            </DetailItem>
            <DetailItem label="Collection started" icon={Clock}>
              {request.collectionStartedAt ? (
                <time dateTime={request.collectionStartedAt}>
                  {formatRequestDateTime(request.collectionStartedAt)}
                </time>
              ) : (
                <span className="font-normal text-muted-foreground">Not started</span>
              )}
            </DetailItem>
            {request.rejection ? (
              <DetailItem label="Rejection reason" icon={FileText}>
                <p className="whitespace-pre-line">{request.rejection.reason}</p>
                <p className="mt-1 text-xs font-normal text-muted-foreground">
                  Rejected at {formatRequestDateTime(request.rejection.rejectedAt)}
                </p>
              </DetailItem>
            ) : null}
            {latestAssignment ? (
              <DetailItem label="Latest assignment event" icon={ClipboardList}>
                <p>{latestAssignment.action.replaceAll("_", " ")}</p>
                <p className="mt-1 text-xs font-normal text-muted-foreground">
                  {formatRequestDateTime(latestAssignment.createdAt)}
                </p>
              </DetailItem>
            ) : null}
          </dl>
        </DetailSection>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <DetailSection
          title="Customer Information"
          description="Contact details captured with this request."
          icon={UserRound}
        >
          <dl className="grid gap-px bg-border/70">
            <DetailItem label="Customer name" icon={UserRound}>
              {request.customerSnapshot.name}
            </DetailItem>
            <DetailItem label="Email" icon={Mail}>
              <a
                href={`mailto:${request.customerSnapshot.email}`}
                className="break-all text-primary underline-offset-4 hover:underline"
              >
                {request.customerSnapshot.email}
              </a>
            </DetailItem>
            <DetailItem label="Phone number" icon={Phone}>
              {hasPhone ? (
                <a
                  href={`tel:${request.customerSnapshot.phoneNumber}`}
                  className="text-primary tabular-nums underline-offset-4 hover:underline"
                >
                  {request.customerSnapshot.phoneNumber}
                </a>
              ) : (
                <span className="font-normal text-muted-foreground">
                  Not provided
                </span>
              )}
            </DetailItem>
          </dl>
        </DetailSection>

        <DetailSection
          title="Pickup Information"
          description="Service area and preferred pickup details."
          icon={MapPin}
        >
          <dl className="grid gap-px bg-border/70">
            <DetailItem label="Service area name" icon={Building2}>
              {request.serviceAreaSnapshot.name}
            </DetailItem>
            <DetailItem label="City/District" icon={MapPin}>
              {request.serviceAreaSnapshot.cityOrDistrict}
            </DetailItem>
            <DetailItem label="Pickup address" icon={MapPin}>
              <p className="whitespace-pre-line">{request.pickupAddress}</p>
            </DetailItem>
            <DetailItem label="Preferred pickup date" icon={CalendarDays}>
              {formatPickupDate(request.preferredPickupDate)}
            </DetailItem>
            <DetailItem label="Preferred time slot" icon={Clock}>
              {getTimeSlotLabel(request.preferredTimeSlot)}
            </DetailItem>
          </dl>
        </DetailSection>
      </div>

      <DetailSection
        title={`Waste Items (${request.items.length})`}
        description="Categories, estimated weights, and itemized pricing."
        icon={Package}
      >
        <ul className="divide-y divide-border/70">
          {request.items.map((item) => (
            <li
              key={item.categoryId}
              className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6"
            >
              <div className="flex min-w-0 items-start gap-3">
                <RequestItemImage
                  src={item.imageUrl}
                  alt={`Uploaded photo for ${item.categoryName}`}
                />
                <div className="min-w-0">
                  <p className="font-heading text-sm font-semibold text-foreground">
                    {item.categoryName}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                    {item.estimatedWeight} kg × {formatBdt(item.pricePerKg)} / kg
                  </p>
                  {item.description?.trim() ? (
                    <p className="mt-1.5 text-sm leading-6 break-words whitespace-pre-line text-muted-foreground">
                      {item.description}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="shrink-0 sm:text-right">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Line subtotal
                </p>
                <p className="mt-1 text-sm font-semibold text-foreground tabular-nums">
                  {formatLineSubtotal(item.lineSubtotal)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </DetailSection>

      <div className="grid gap-6 lg:grid-cols-2">
        <DetailSection
          title="Payment Summary"
          description="Estimated fee calculated from the submitted items."
          icon={ReceiptText}
        >
          <div className="bg-card px-5 py-5 sm:px-6">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Estimated total fee
            </p>
            <p className="mt-1 font-heading text-2xl font-bold tracking-tight text-primary tabular-nums">
              {formatBdt(request.estimatedFee)}
            </p>
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-2.5 py-1 text-xs font-medium text-muted-foreground">
              <Coins aria-hidden="true" className="size-3.5 text-secondary" />
              Currency: {request.currency}
            </p>
          </div>
        </DetailSection>

        <DetailSection
          title="Additional Information"
          description="Customer notes and request timestamps."
          icon={FileText}
        >
          <dl className="grid gap-px bg-border/70">
            {instructions ? (
              <DetailItem label="Additional instructions" icon={FileText}>
                <p className="whitespace-pre-line">{instructions}</p>
              </DetailItem>
            ) : null}
            <DetailItem label="Created date/time" icon={CalendarDays}>
              {createdAt === "—" ? (
                "—"
              ) : (
                <time dateTime={request.createdAt}>{createdAt}</time>
              )}
            </DetailItem>
            <DetailItem label="Updated date/time" icon={Clock}>
              {updatedAt === "—" ? (
                "—"
              ) : (
                <time dateTime={request.updatedAt}>{updatedAt}</time>
              )}
            </DetailItem>
          </dl>
        </DetailSection>
      </div>
    </section>
  );
}

function DetailSection({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm shadow-foreground/5">
      <div className="flex items-start gap-3 border-b border-border/70 px-5 py-4 sm:px-6">
        <Icon
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-secondary"
        />
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground">
            {title}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

function DetailItem({
  label,
  icon: Icon,
  children,
}: {
  label: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <div className="bg-card px-5 py-4 sm:px-6">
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
