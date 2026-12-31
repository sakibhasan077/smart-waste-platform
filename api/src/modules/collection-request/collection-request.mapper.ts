import type {
  AdminCollectionRequestResponse,
  CollectionRequestAdminSummary,
  CollectionRequestCustomerDetailResponse,
  CollectionRequestCustomerSummary,
  CollectionRequestItemResponse,
  CollectionRequestOperatorDetailResponse,
  CollectionRequestOperatorSummary,
  CollectionRequestRecord,
  CollectionRequestResponse,
} from "./collection-request.interface.js";

const toIsoString = (
  value: Date | string | null | undefined,
): string | undefined => {
  if (value === undefined || value === null) {
    return undefined;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
};

const toItemResponse = (
  item: CollectionRequestRecord["items"][number],
): CollectionRequestItemResponse => ({
  categoryId: String(item.categoryId),
  categoryName: item.categoryName,
  pricePerKg: item.pricePerKg,
  estimatedWeight: item.estimatedWeight,
  lineSubtotal: item.lineSubtotal,
  ...(item.description !== undefined ? { description: item.description } : {}),
  ...(item.imageId !== undefined ? { imageId: String(item.imageId) } : {}),
  ...(item.imageUrl !== undefined ? { imageUrl: item.imageUrl } : {}),
});

export const toCollectionRequestResponse = (
  record: CollectionRequestRecord,
): CollectionRequestResponse => {
  const createdAt = toIsoString(record.createdAt);
  const updatedAt = toIsoString(record.updatedAt);
  return {
    _id: String(record._id),
    requestNumber: record.requestNumber,
    customerId: record.customerId,
    customerSnapshot: {
      name: record.customerSnapshot.name,
      email: record.customerSnapshot.email,
      ...(record.customerSnapshot.phoneNumber
        ? { phoneNumber: record.customerSnapshot.phoneNumber }
        : {}),
    },
    serviceAreaId: String(record.serviceAreaId),
    serviceAreaSnapshot: {
      name: record.serviceAreaSnapshot.name,
      cityOrDistrict: record.serviceAreaSnapshot.cityOrDistrict,
    },
    items: record.items.map(toItemResponse),
    pickupAddress: record.pickupAddress,
    preferredPickupDate: record.preferredPickupDate,
    preferredTimeSlot: record.preferredTimeSlot,
    ...(record.additionalInstructions !== undefined
      ? { additionalInstructions: record.additionalInstructions }
      : {}),
    requestStatus: record.requestStatus,
    paymentStatus: record.paymentStatus,
    estimatedFee: record.estimatedFee,
    currency: record.currency,
    ...(createdAt ? { createdAt } : {}),
    ...(updatedAt ? { updatedAt } : {}),
  };
};

export const toAdminCollectionRequestResponse = (
  record: CollectionRequestRecord,
): AdminCollectionRequestResponse => {
  const response = toCollectionRequestResponse(record);
  return {
    ...response,
    operatorId: record.operatorId ?? null,
    assignmentHistory: (record.assignmentHistory ?? []).map((event) => ({
      ...event,
      createdAt: event.createdAt.toISOString(),
    })),
    rejection: record.rejection
      ? {
          reason: record.rejection.reason,
          rejectedBy: record.rejection.rejectedBy,
          rejectedAt: record.rejection.rejectedAt.toISOString(),
        }
      : null,
    collectionStartedAt: toIsoString(record.collectionStartedAt) ?? null,
  };
};

export const toAdminRequestSummary = (
  record: CollectionRequestRecord,
): CollectionRequestAdminSummary => {
  const createdAt = toIsoString(record.createdAt);
  const updatedAt = toIsoString(record.updatedAt);
  return {
    _id: String(record._id),
    requestNumber: record.requestNumber,
    customerSnapshot: {
      name: record.customerSnapshot.name,
      email: record.customerSnapshot.email,
      ...(record.customerSnapshot.phoneNumber
        ? { phoneNumber: record.customerSnapshot.phoneNumber }
        : {}),
    },
    serviceAreaSnapshot: {
      name: record.serviceAreaSnapshot.name,
      cityOrDistrict: record.serviceAreaSnapshot.cityOrDistrict,
    },
    preferredPickupDate: record.preferredPickupDate,
    preferredTimeSlot: record.preferredTimeSlot,
    requestStatus: record.requestStatus,
    paymentStatus: record.paymentStatus,
    estimatedFee: record.estimatedFee,
    currency: record.currency,
    itemCount: record.items.length,
    operatorId: record.operatorId ?? null,
    ...(createdAt ? { createdAt } : {}),
    ...(updatedAt ? { updatedAt } : {}),
  };
};

export const toCustomerRequestSummary = (
  record: CollectionRequestRecord,
): CollectionRequestCustomerSummary => {
  const createdAt = toIsoString(record.createdAt);
  const updatedAt = toIsoString(record.updatedAt);
  return {
    _id: String(record._id),
    requestNumber: record.requestNumber,
    serviceAreaSnapshot: {
      name: record.serviceAreaSnapshot.name,
      cityOrDistrict: record.serviceAreaSnapshot.cityOrDistrict,
    },
    preferredPickupDate: record.preferredPickupDate,
    preferredTimeSlot: record.preferredTimeSlot,
    requestStatus: record.requestStatus,
    paymentStatus: record.paymentStatus,
    estimatedFee: record.estimatedFee,
    currency: record.currency,
    itemCount: record.items.length,
    ...(createdAt ? { createdAt } : {}),
    ...(updatedAt ? { updatedAt } : {}),
  };
};

export const toCustomerCollectionRequestResponse = (
  record: CollectionRequestRecord,
): CollectionRequestCustomerDetailResponse => {
  const createdAt = toIsoString(record.createdAt);
  const updatedAt = toIsoString(record.updatedAt);
  return {
    _id: String(record._id),
    requestNumber: record.requestNumber,
    serviceAreaSnapshot: {
      name: record.serviceAreaSnapshot.name,
      cityOrDistrict: record.serviceAreaSnapshot.cityOrDistrict,
    },
    items: record.items.map(toItemResponse),
    pickupAddress: record.pickupAddress,
    preferredPickupDate: record.preferredPickupDate,
    preferredTimeSlot: record.preferredTimeSlot,
    ...(record.additionalInstructions !== undefined
      ? { additionalInstructions: record.additionalInstructions }
      : {}),
    requestStatus: record.requestStatus,
    paymentStatus: record.paymentStatus,
    estimatedFee: record.estimatedFee,
    currency: record.currency,
    rejection: record.rejection
      ? {
          reason: record.rejection.reason,
          rejectedAt: record.rejection.rejectedAt.toISOString(),
        }
      : null,
    collectionStartedAt: toIsoString(record.collectionStartedAt) ?? null,
    ...(createdAt ? { createdAt } : {}),
    ...(updatedAt ? { updatedAt } : {}),
  };
};

export const toOperatorAssignmentSummary = (
  record: CollectionRequestRecord,
): CollectionRequestOperatorSummary => {
  const createdAt = toIsoString(record.createdAt);
  const updatedAt = toIsoString(record.updatedAt);
  return {
    _id: String(record._id),
    requestNumber: record.requestNumber,
    customerSnapshot: {
      name: record.customerSnapshot.name,
      email: record.customerSnapshot.email,
      ...(record.customerSnapshot.phoneNumber
        ? { phoneNumber: record.customerSnapshot.phoneNumber }
        : {}),
    },
    serviceAreaSnapshot: {
      name: record.serviceAreaSnapshot.name,
      cityOrDistrict: record.serviceAreaSnapshot.cityOrDistrict,
    },
    pickupAddress: record.pickupAddress,
    preferredPickupDate: record.preferredPickupDate,
    preferredTimeSlot: record.preferredTimeSlot,
    requestStatus: record.requestStatus,
    paymentStatus: record.paymentStatus,
    estimatedFee: record.estimatedFee,
    currency: record.currency,
    itemCount: record.items.length,
    collectionStartedAt: toIsoString(record.collectionStartedAt) ?? null,
    ...(createdAt ? { createdAt } : {}),
    ...(updatedAt ? { updatedAt } : {}),
  };
};

export const toOperatorAssignmentDetailResponse = (
  record: CollectionRequestRecord,
): CollectionRequestOperatorDetailResponse => {
  const createdAt = toIsoString(record.createdAt);
  const updatedAt = toIsoString(record.updatedAt);
  return {
    _id: String(record._id),
    requestNumber: record.requestNumber,
    customerSnapshot: {
      name: record.customerSnapshot.name,
      email: record.customerSnapshot.email,
      ...(record.customerSnapshot.phoneNumber
        ? { phoneNumber: record.customerSnapshot.phoneNumber }
        : {}),
    },
    serviceAreaSnapshot: {
      name: record.serviceAreaSnapshot.name,
      cityOrDistrict: record.serviceAreaSnapshot.cityOrDistrict,
    },
    items: record.items.map(toItemResponse),
    pickupAddress: record.pickupAddress,
    preferredPickupDate: record.preferredPickupDate,
    preferredTimeSlot: record.preferredTimeSlot,
    ...(record.additionalInstructions !== undefined
      ? { additionalInstructions: record.additionalInstructions }
      : {}),
    requestStatus: record.requestStatus,
    paymentStatus: record.paymentStatus,
    estimatedFee: record.estimatedFee,
    currency: record.currency,
    collectionStartedAt: toIsoString(record.collectionStartedAt) ?? null,
    ...(createdAt ? { createdAt } : {}),
    ...(updatedAt ? { updatedAt } : {}),
  };
};
