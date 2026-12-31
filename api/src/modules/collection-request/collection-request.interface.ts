import type { ClientSession, Types } from "mongoose";
import type {
  ImageStatus,
  PaymentStatus,
  RequestStatus,
  AssignmentAction,
  SubmissionStatus,
  TimeSlot,
} from "./collection-request.constants.js";

export interface NormalizedRequestItemInput {
  categoryId: string;
  estimatedWeight: number;
  description?: string;
  imageId?: string;
}

export interface NormalizedRequestInput {
  serviceAreaId: string;
  items: NormalizedRequestItemInput[];
  pickupAddress: string;
  preferredPickupDate: string;
  preferredTimeSlot: TimeSlot;
  additionalInstructions?: string;
}

export interface CustomerSnapshot {
  name: string;
  email: string;
  phoneNumber?: string;
}

export interface AuthenticatedCustomer {
  id: string;
  role?: string;
  name?: string;
  email?: string;
  phoneNumber?: string;
}

export interface ServiceAreaSnapshot {
  name: string;
  cityOrDistrict: string;
}

export interface RequestItemSnapshot {
  categoryId: string;
  categoryName: string;
  pricePerKg: number;
  estimatedWeight: number;
  /** Exact, unrounded decimal string in BDT. */
  lineSubtotal: string;
  description?: string;
  imageId?: string;
  imageUrl?: string;
}

export interface CollectionRequest {
  requestNumber: string;
  customerId: string;
  customerSnapshot: CustomerSnapshot;
  serviceAreaId: string;
  serviceAreaSnapshot: ServiceAreaSnapshot;
  items: RequestItemSnapshot[];
  pickupAddress: string;
  preferredPickupDate: string;
  preferredTimeSlot: TimeSlot;
  additionalInstructions?: string;
  requestStatus: RequestStatus;
  paymentStatus: PaymentStatus;
  operatorId?: string | null;
  assignmentHistory?: AssignmentHistoryEvent[];
  rejection?: RejectionDetails | null;
  collectionStartedAt?: Date | null;
  notificationOutbox?: NotificationOutboxEvent[];
  estimatedFee: number;
  currency: "BDT";
  idempotencyKey: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface AssignmentHistoryEvent {
  action: AssignmentAction;
  previousOperatorId: string | null;
  operatorId: string | null;
  changedBy: string;
  reason: string | null;
  createdAt: Date;
}

export interface RejectionDetails {
  reason: string;
  rejectedBy: string;
  rejectedAt: Date;
}

export interface NotificationOutboxEvent {
  eventKey: string;
  recipientId: string;
  type: string;
  title: string;
  message: string;
  createdAt: Date;
  deliveredAt?: Date;
  attempts?: number;
  nextRetryAt?: Date;
  claimToken?: string;
  claimExpiresAt?: Date;
}

export interface ClaimedNotificationOutboxEvent {
  requestId: string;
  event: NotificationOutboxEvent;
}

export interface NotificationOutboxRepository {
  claimPendingNotificationEvent(input: {
    now: Date;
    claimToken: string;
    claimExpiresAt: Date;
    requestId?: string;
  }): Promise<ClaimedNotificationOutboxEvent | null>;
  markNotificationEventDelivered(
    requestId: string,
    eventKey: string,
    claimToken: string,
    deliveredAt: Date,
  ): Promise<boolean>;
  releaseNotificationEventClaim(
    requestId: string,
    eventKey: string,
    claimToken: string,
    nextRetryAt: Date,
  ): Promise<boolean>;
}

export interface CollectionRequestRecord extends CollectionRequest {
  _id: Types.ObjectId;
}

export interface WasteImage {
  ownerId: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  status: ImageStatus;
  requestId?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface WasteImageRecord extends WasteImage {
  _id: Types.ObjectId;
}

export interface RequestSubmission {
  customerId: string;
  idempotencyKey: string;
  fingerprint: string;
  status: SubmissionStatus;
  lockToken: string;
  attemptRequestId: Types.ObjectId;
  lockedAt: Date;
  leaseExpiresAt: Date;
  lastFenceCheckAt?: Date;
  /** Set atomically by the lease owner immediately before inserting the request. */
  commitToken?: string;
  committedAt?: Date;
  completedRequestId?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface RequestSubmissionRecord extends RequestSubmission {
  _id: Types.ObjectId;
}

export interface RequestCounterRecord {
  _id: string;
  sequence: number;
  updatedAt?: Date;
}

export interface ServiceAreaCatalogRecord {
  _id: Types.ObjectId;
  name: string;
  cityOrDistrict: string;
  isActive: boolean;
}

export interface CategoryCatalogRecord {
  _id: Types.ObjectId;
  name: string;
  pricePerKg: number;
  isActive: boolean;
}

export interface AdminRequestListQuery {
  page: number;
  limit: number;
  search?: string;
  requestStatus?: RequestStatus;
  paymentStatus?: PaymentStatus;
}

export interface AdminRequestListFilter {
  requestStatus?: RequestStatus;
  paymentStatus?: PaymentStatus;
  $or?: Array<
    | { requestNumber: { $regex: string; $options: "i" } }
    | { "customerSnapshot.name": { $regex: string; $options: "i" } }
  >;
}

export interface AdminRequestListFindOptions {
  filter: AdminRequestListFilter;
  sort: { createdAt: -1; _id: -1 };
  skip: number;
  limit: number;
}

export interface AdminRequestListResult {
  requests: CollectionRequestAdminSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CustomerRequestListQuery {
  page: number;
  limit: number;
  search?: string;
  requestStatus?: RequestStatus;
}

export interface CustomerRequestListFilter {
  customerId: string;
  requestStatus?: RequestStatus;
  requestNumber?: { $regex: string; $options: "i" };
}

export interface CustomerRequestListResult {
  requests: CollectionRequestCustomerSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface OperatorAssignmentListQuery {
  page: number;
  limit: number;
  search?: string;
  requestStatus?: RequestStatus;
}

export interface OperatorAssignmentListFilter {
  operatorId: string;
  requestStatus?: RequestStatus;
  requestNumber?: { $regex: string; $options: "i" };
}

export interface OperatorAssignmentListResult {
  requests: CollectionRequestOperatorSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CollectionRequestItemResponse {
  categoryId: string;
  categoryName: string;
  pricePerKg: number;
  estimatedWeight: number;
  lineSubtotal: string;
  description?: string;
  imageId?: string;
  imageUrl?: string;
}

export interface CollectionRequestResponse {
  _id: string;
  requestNumber: string;
  customerId: string;
  customerSnapshot: CustomerSnapshot;
  serviceAreaId: string;
  serviceAreaSnapshot: ServiceAreaSnapshot;
  items: CollectionRequestItemResponse[];
  pickupAddress: string;
  preferredPickupDate: string;
  preferredTimeSlot: TimeSlot;
  additionalInstructions?: string;
  requestStatus: RequestStatus;
  paymentStatus: PaymentStatus;
  estimatedFee: number;
  currency: "BDT";
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminCollectionRequestResponse extends CollectionRequestResponse {
  operatorId: string | null;
  assignmentHistory: Array<
    Omit<AssignmentHistoryEvent, "createdAt"> & { createdAt: string }
  >;
  rejection: Omit<RejectionDetails, "rejectedAt"> & { rejectedAt: string } | null;
  collectionStartedAt: string | null;
}

export interface CollectionRequestAdminSummary {
  _id: string;
  requestNumber: string;
  customerSnapshot: CustomerSnapshot;
  serviceAreaSnapshot: ServiceAreaSnapshot;
  preferredPickupDate: string;
  preferredTimeSlot: TimeSlot;
  requestStatus: RequestStatus;
  paymentStatus: PaymentStatus;
  estimatedFee: number;
  currency: "BDT";
  itemCount: number;
  operatorId: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CollectionRequestCustomerSummary {
  _id: string;
  requestNumber: string;
  serviceAreaSnapshot: ServiceAreaSnapshot;
  preferredPickupDate: string;
  preferredTimeSlot: TimeSlot;
  requestStatus: RequestStatus;
  paymentStatus: PaymentStatus;
  estimatedFee: number;
  currency: "BDT";
  itemCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CollectionRequestCustomerDetailResponse {
  _id: string;
  requestNumber: string;
  serviceAreaSnapshot: ServiceAreaSnapshot;
  items: CollectionRequestItemResponse[];
  pickupAddress: string;
  preferredPickupDate: string;
  preferredTimeSlot: TimeSlot;
  additionalInstructions?: string;
  requestStatus: RequestStatus;
  paymentStatus: PaymentStatus;
  estimatedFee: number;
  currency: "BDT";
  rejection: { reason: string; rejectedAt: string } | null;
  collectionStartedAt: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CollectionRequestOperatorSummary {
  _id: string;
  requestNumber: string;
  customerSnapshot: CustomerSnapshot;
  serviceAreaSnapshot: ServiceAreaSnapshot;
  pickupAddress: string;
  preferredPickupDate: string;
  preferredTimeSlot: TimeSlot;
  requestStatus: RequestStatus;
  paymentStatus: PaymentStatus;
  estimatedFee: number;
  currency: "BDT";
  itemCount: number;
  collectionStartedAt: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CollectionRequestOperatorDetailResponse {
  _id: string;
  requestNumber: string;
  customerSnapshot: CustomerSnapshot;
  serviceAreaSnapshot: ServiceAreaSnapshot;
  items: CollectionRequestItemResponse[];
  pickupAddress: string;
  preferredPickupDate: string;
  preferredTimeSlot: TimeSlot;
  additionalInstructions?: string;
  requestStatus: RequestStatus;
  paymentStatus: PaymentStatus;
  estimatedFee: number;
  currency: "BDT";
  collectionStartedAt: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface RequestPreviewResult {
  serviceArea: {
    _id: string;
    name: string;
    cityOrDistrict: string;
  };
  items: CollectionRequestItemResponse[];
  pickupAddress: string;
  preferredPickupDate: string;
  preferredTimeSlot: TimeSlot;
  additionalInstructions?: string;
  estimatedFee: number;
  currency: "BDT";
  reviewToken: string;
  reviewExpiresAt: string;
}

export interface CreateRequestResult {
  request: CollectionRequestResponse;
  replayed: boolean;
}

export interface UploadWasteImageResult {
  imageId: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
}

export interface RequestSubmissionTakeoverInput {
  customerId: string;
  idempotencyKey: string;
  observedLockToken: string;
  newLockToken: string;
  newAttemptRequestId: Types.ObjectId;
  now: Date;
  leaseExpiresAt: Date;
}

export interface ReservationFenceInput {
  customerId: string;
  idempotencyKey: string;
  lockToken: string;
  now: Date;
}

export interface ReservationCompleteInput {
  customerId: string;
  idempotencyKey: string;
  lockToken: string;
  completedRequestId: Types.ObjectId;
}

export interface ReservationReleaseInput {
  customerId: string;
  idempotencyKey: string;
  lockToken: string;
}

export interface CollectionRequestRepository {
  findServiceAreaById(id: string): Promise<ServiceAreaCatalogRecord | null>;
  findCategoriesByIds(ids: string[]): Promise<CategoryCatalogRecord[]>;
  findImagesByIds(ids: string[]): Promise<WasteImageRecord[]>;
  claimImage(params: {
    imageId: string;
    ownerId: string;
    requestId: Types.ObjectId;
  }): Promise<WasteImageRecord | null>;
  releaseImagesByAttempt(params: {
    ownerId: string;
    requestId: Types.ObjectId;
  }): Promise<number>;
  findSubmission(
    customerId: string,
    idempotencyKey: string,
  ): Promise<RequestSubmissionRecord | null>;
  createSubmission(
    submission: RequestSubmission,
  ): Promise<RequestSubmissionRecord>;
  takeoverSubmission(
    input: RequestSubmissionTakeoverInput,
  ): Promise<RequestSubmissionRecord | null>;
  fenceCheck(input: ReservationFenceInput): Promise<boolean>;
  claimInsertOwnership(input: ReservationFenceInput): Promise<boolean>;
  completeSubmission(input: ReservationCompleteInput): Promise<boolean>;
  releaseSubmission(input: ReservationReleaseInput): Promise<boolean>;
  findRequestById(id: string | Types.ObjectId): Promise<CollectionRequestRecord | null>;
  findRequestByCustomerAndKey(
    customerId: string,
    idempotencyKey: string,
  ): Promise<CollectionRequestRecord | null>;
  createRequest(
    request: CollectionRequest & { _id: Types.ObjectId },
  ): Promise<CollectionRequestRecord>;
  nextRequestSequence(dateKey: string): Promise<number>;
  listRequests(
    options: AdminRequestListFindOptions,
  ): Promise<CollectionRequestRecord[]>;
  countRequests(filter: AdminRequestListFilter): Promise<number>;
  findRequestByIdForCustomer(
    requestId: string | Types.ObjectId,
    customerId: string,
  ): Promise<CollectionRequestRecord | null>;
  listCustomerRequests(options: {
    filter: CustomerRequestListFilter;
    skip: number;
    limit: number;
  }): Promise<CollectionRequestRecord[]>;
  countCustomerRequests(filter: CustomerRequestListFilter): Promise<number>;
  findRequestByIdForOperator(
    requestId: string | Types.ObjectId,
    operatorId: string,
  ): Promise<CollectionRequestRecord | null>;
  listOperatorAssignments(options: {
    filter: OperatorAssignmentListFilter;
    skip: number;
    limit: number;
  }): Promise<CollectionRequestRecord[]>;
  countOperatorAssignments(
    filter: OperatorAssignmentListFilter,
  ): Promise<number>;
  approveRequest(input: {
    requestId: string;
    operatorId: string;
    changedBy: string;
    now: Date;
    notifications: NotificationOutboxEvent[];
    session?: ClientSession;
  }): Promise<CollectionRequestRecord | null>;
  scheduleRequest(input: {
    requestId: string;
    operatorId: string;
    session?: ClientSession;
  }): Promise<CollectionRequestRecord | null>;
  reassignRequest(input: {
    requestId: string;
    expectedOperatorId: string | null;
    expectedStatus: "APPROVED" | "SCHEDULED";
    operatorId: string;
    changedBy: string;
    reason: string;
    now: Date;
    notifications: NotificationOutboxEvent[];
    session?: ClientSession;
  }): Promise<CollectionRequestRecord | null>;
  rejectRequest(input: {
    requestId: string;
    changedBy: string;
    reason: string;
    now: Date;
    notifications: NotificationOutboxEvent[];
    session?: ClientSession;
  }): Promise<CollectionRequestRecord | null>;
  startCollection(input: {
    requestId: string;
    operatorId: string;
    now: Date;
    session?: ClientSession;
  }): Promise<CollectionRequestRecord | null>;
  unassignRequests(input: {
    operatorId: string;
    changedBy: string;
    now: Date;
    session?: ClientSession;
  }): Promise<number>;
  countEligibleAssignedRequests(
    operatorId: string,
    session?: ClientSession,
  ): Promise<number>;
  getPendingNotificationEvents(requestId: string): Promise<NotificationOutboxEvent[]>;
  claimPendingNotificationEvent(input: {
    now: Date;
    claimToken: string;
    claimExpiresAt: Date;
    requestId?: string;
  }): Promise<ClaimedNotificationOutboxEvent | null>;
  markNotificationEventDelivered(
    requestId: string,
    eventKey: string,
    claimToken: string,
    deliveredAt: Date,
  ): Promise<boolean>;
  releaseNotificationEventClaim(
    requestId: string,
    eventKey: string,
    claimToken: string,
    nextRetryAt: Date,
  ): Promise<boolean>;
}
