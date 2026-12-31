export const REQUEST_TIME_SLOTS = ["MORNING", "AFTERNOON", "EVENING"] as const;

export type RequestTimeSlot = (typeof REQUEST_TIME_SLOTS)[number];

export const REQUEST_STATUSES = [
  "REQUESTED",
  "APPROVED",
  "REJECTED",
  "SCHEDULED",
  "COLLECTED",
  "AWAITING_PAYMENT",
  "PAID",
  "COMPLETED",
  "CANCELLED",
] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const PAYMENT_STATUSES = [
  "UNPAID",
  "PENDING",
  "PAID",
  "FAILED",
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface CollectionRequestItemInput {
  categoryId: string;
  estimatedWeight: number;
  description?: string;
  imageId?: string;
}

export interface CollectionRequestInput {
  serviceAreaId: string;
  items: CollectionRequestItemInput[];
  pickupAddress: string;
  preferredPickupDate: string;
  preferredTimeSlot: RequestTimeSlot;
  additionalInstructions?: string;
}

export interface CustomerSnapshot {
  name: string;
  email: string;
  phoneNumber?: string;
}

export interface ServiceAreaSnapshot {
  name: string;
  cityOrDistrict: string;
}

export interface CollectionRequestItem {
  categoryId: string;
  categoryName: string;
  pricePerKg: number;
  estimatedWeight: number;
  lineSubtotal: string;
  description?: string;
  imageId?: string;
  imageUrl?: string;
}

export interface CollectionRequestPreview {
  serviceArea: {
    _id: string;
    name: string;
    cityOrDistrict: string;
  };
  items: CollectionRequestItem[];
  pickupAddress: string;
  preferredPickupDate: string;
  preferredTimeSlot: RequestTimeSlot;
  additionalInstructions?: string;
  estimatedFee: number;
  currency: "BDT";
  reviewToken: string;
  reviewExpiresAt: string;
}

export type AssignmentAction = "ASSIGNED" | "REASSIGNED" | "UNASSIGNED";

export interface AssignmentHistoryEvent {
  action: AssignmentAction;
  previousOperatorId: string | null;
  operatorId: string | null;
  changedBy: string;
  reason: string | null;
  createdAt: string;
}

export interface RequestRejection {
  reason: string;
  rejectedBy: string;
  rejectedAt: string;
}

export interface CollectionRequest {
  _id: string;
  requestNumber: string;
  customerId: string;
  customerSnapshot: CustomerSnapshot;
  serviceAreaId: string;
  serviceAreaSnapshot: ServiceAreaSnapshot;
  items: CollectionRequestItem[];
  pickupAddress: string;
  preferredPickupDate: string;
  preferredTimeSlot: RequestTimeSlot;
  additionalInstructions?: string;
  requestStatus: RequestStatus;
  paymentStatus: PaymentStatus;
  estimatedFee: number;
  currency: "BDT";
  createdAt?: string;
  updatedAt?: string;
  operatorId?: string | null;
  assignmentHistory?: AssignmentHistoryEvent[];
  rejection?: RequestRejection | null;
  collectionStartedAt?: string | null;
}

export interface CollectionRequestAdminSummary {
  _id: string;
  requestNumber: string;
  customerSnapshot: CustomerSnapshot;
  serviceAreaSnapshot: ServiceAreaSnapshot;
  preferredPickupDate: string;
  preferredTimeSlot: RequestTimeSlot;
  requestStatus: RequestStatus;
  paymentStatus: PaymentStatus;
  estimatedFee: number;
  currency: "BDT";
  itemCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CollectionRequestPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CollectionRequestAdminListResult {
  requests: CollectionRequestAdminSummary[];
  pagination: CollectionRequestPagination;
}

export interface CollectionRequestAdminListParams {
  page?: number;
  limit?: number;
  search?: string;
  requestStatus?: RequestStatus;
  paymentStatus?: PaymentStatus;
}

export interface UploadedWasteImage {
  imageId: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
}

export type CollectionRequestApiResponse<T> =
  | {
      success: true;
      message: string;
      data: T;
    }
  | {
      success: false;
      message: string;
      code?: string;
      details?: unknown;
    };

export interface CreateCollectionRequestActionInput {
  request: CollectionRequestInput;
  reviewToken: string;
  idempotencyKey: string;
}

export type CollectionRequestActionFailure = {
  success: false;
  message: string;
  code?: string;
  field?: string;
};

export type PreviewCollectionRequestResult =
  | {
      success: true;
      message: string;
      data: CollectionRequestPreview;
    }
  | CollectionRequestActionFailure;

export type UploadCollectionRequestImageResult =
  | {
      success: true;
      message: string;
      data: UploadedWasteImage;
    }
  | CollectionRequestActionFailure;

export type CreateCollectionRequestResult =
  | {
      success: true;
      message: string;
      data: CollectionRequest;
      replayed: boolean;
    }
  | CollectionRequestActionFailure;
