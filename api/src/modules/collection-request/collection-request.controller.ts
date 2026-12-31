import type { RequestHandler } from "express";
import AppError from "../../errors/AppError.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import { ERROR_CODES } from "./collection-request.constants.js";
import { uploadWasteImage } from "./collection-request.image.service.js";
import {
  approveAdminCollectionRequest,
  createCollectionRequest,
  getAdminCollectionRequest,
  getCustomerCollectionRequest,
  getOperatorAssignment,
  listAdminCollectionRequests,
  listCustomerCollectionRequests,
  listOperatorAssignments,
  previewCollectionRequest,
  reassignAdminCollectionRequest,
  rejectAdminCollectionRequest,
  scheduleAdminCollectionRequest,
  retryAdminRequestNotifications,
  startOperatorCollection,
} from "./collection-request.service.js";
import type { Request } from "express";
import { isRecord } from "./collection-request.validation.js";

const requireAdminId = (req: Request): string => {
  if (req.user?.role !== "admin") {
    throw new AppError(403, "Insufficient permissions", {
      code: ERROR_CODES.FORBIDDEN,
    });
  }
  return req.user.id;
};

const getAuthHeaders = (req: Request): Headers => {
  const authorization = req.get("authorization");
  if (!authorization || !/^Bearer\s+\S+$/i.test(authorization)) {
    throw new AppError(401, "Authentication required", {
      code: ERROR_CODES.AUTH_REQUIRED,
    });
  }
  return new Headers({ authorization });
};

const requireAuthenticatedUser = (req: Parameters<RequestHandler>[0]) => {
  if (!req.user) {
    throw new AppError(401, "Authentication required", {
      code: ERROR_CODES.AUTH_REQUIRED,
    });
  }
  return req.user;
};

export const previewCollectionRequestController: RequestHandler = catchAsync(
  async (req, res) => {
    const user = requireAuthenticatedUser(req);
    const result = await previewCollectionRequest(user, req.body);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Collection request preview calculated successfully",
      data: result,
    });
  },
);

export const uploadCollectionRequestImageController: RequestHandler =
  catchAsync(async (req, res) => {
    const user = requireAuthenticatedUser(req);
    if (!req.file) {
      throw new AppError(400, "Image file is required", {
        code: ERROR_CODES.VALIDATION_ERROR,
      });
    }
    const result = await uploadWasteImage(
      user,
      req.file.buffer,
      req.file.mimetype,
    );
    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: "Image uploaded successfully",
      data: result,
    });
  });

export const createCollectionRequestController: RequestHandler = catchAsync(
  async (req, res) => {
    const user = requireAuthenticatedUser(req);
    const idempotencyKey = req.get("idempotency-key");
    const result = await createCollectionRequest(
      user,
      req.body,
      idempotencyKey,
    );
    sendResponse(res, {
      statusCode: result.replayed ? 200 : 201,
      success: true,
      message: result.replayed
        ? "Collection request already submitted"
        : "Collection request submitted successfully",
      data: result.request,
    });
  },
);

export const listMyCollectionRequestsController: RequestHandler = catchAsync(
  async (req, res) => {
    const user = requireAuthenticatedUser(req);
    if (user.role !== "customer") {
      throw new AppError(403, "Insufficient permissions", {
        code: ERROR_CODES.FORBIDDEN,
      });
    }
    const result = await listCustomerCollectionRequests(user.id, req.query);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Collection requests retrieved successfully",
      data: result,
    });
  },
);

export const getMyCollectionRequestController: RequestHandler = catchAsync(
  async (req, res) => {
    const user = requireAuthenticatedUser(req);
    if (user.role !== "customer") {
      throw new AppError(403, "Insufficient permissions", {
        code: ERROR_CODES.FORBIDDEN,
      });
    }
    const requestId =
      typeof req.params.requestId === "string" ? req.params.requestId : "";
    const result = await getCustomerCollectionRequest(user.id, requestId);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Collection request retrieved successfully",
      data: result,
    });
  },
);

export const listAdminCollectionRequestsController: RequestHandler =
  catchAsync(async (req, res) => {
    const result = await listAdminCollectionRequests(req.query);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Collection requests retrieved successfully",
      data: result,
    });
  });

export const getAdminCollectionRequestController: RequestHandler = catchAsync(
  async (req, res) => {
    const requestId =
      typeof req.params.requestId === "string" ? req.params.requestId : "";
    const result = await getAdminCollectionRequest(requestId);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Collection request retrieved successfully",
      data: result,
    });
  },
);

export const approveAdminCollectionRequestController: RequestHandler =
  catchAsync(async (req, res) => {
    const body = req.body;
    if (!isRecord(body) || Object.keys(body).some((key) => key !== "operatorId")) {
      throw new AppError(400, "Only operatorId is accepted");
    }
    const result = await approveAdminCollectionRequest(
      getAuthHeaders(req),
      typeof req.params.requestId === "string" ? req.params.requestId : "",
      body.operatorId,
      requireAdminId(req),
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Collection request approved and assigned successfully",
      data: result,
    });
  });

export const reassignAdminCollectionRequestController: RequestHandler =
  catchAsync(async (req, res) => {
    const result = await reassignAdminCollectionRequest(
      getAuthHeaders(req),
      typeof req.params.requestId === "string" ? req.params.requestId : "",
      req.body,
      requireAdminId(req),
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Collection request reassigned successfully",
      data: result,
    });
  });

export const createScheduleAdminCollectionRequestController = (
  scheduleRequest: (
    headers: Headers,
    requestId: string,
  ) => Promise<unknown> = scheduleAdminCollectionRequest,
): RequestHandler =>
  catchAsync(async (req, res) => {
    requireAdminId(req);
    if (
      req.body !== undefined &&
      (!isRecord(req.body) || Object.keys(req.body).length > 0)
    ) {
      throw new AppError(400, "Scheduling does not accept request fields");
    }
    const result = await scheduleRequest(
      getAuthHeaders(req),
      typeof req.params.requestId === "string" ? req.params.requestId : "",
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Collection request scheduled successfully",
      data: result,
    });
  });

export const scheduleAdminCollectionRequestController =
  createScheduleAdminCollectionRequestController();

export const rejectAdminCollectionRequestController: RequestHandler =
  catchAsync(async (req, res) => {
    const body = req.body;
    if (!isRecord(body) || Object.keys(body).some((key) => key !== "reason")) {
      throw new AppError(400, "Only reason is accepted");
    }
    const result = await rejectAdminCollectionRequest(
      typeof req.params.requestId === "string" ? req.params.requestId : "",
      body.reason,
      requireAdminId(req),
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Collection request rejected successfully",
      data: result,
    });
  });

export const listOperatorAssignmentsController: RequestHandler = catchAsync(
  async (req, res) => {
    if (req.user?.role !== "operator") {
      throw new AppError(403, "Insufficient permissions", {
        code: ERROR_CODES.FORBIDDEN,
      });
    }
    const result = await listOperatorAssignments(req.user.id, req.query);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Assigned collection requests retrieved successfully",
      data: result,
    });
  },
);

export const getOperatorAssignmentController: RequestHandler = catchAsync(
  async (req, res) => {
    if (req.user?.role !== "operator") {
      throw new AppError(403, "Insufficient permissions", {
        code: ERROR_CODES.FORBIDDEN,
      });
    }
    const requestId =
      typeof req.params.requestId === "string" ? req.params.requestId : "";
    const result = await getOperatorAssignment(req.user.id, requestId);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Assigned collection request retrieved successfully",
      data: result,
    });
  },
);

export const startOperatorCollectionController: RequestHandler = catchAsync(
  async (req, res) => {
    if (req.user?.role !== "operator") {
      throw new AppError(403, "Insufficient permissions", {
        code: ERROR_CODES.FORBIDDEN,
      });
    }
    const requestId =
      typeof req.params.requestId === "string" ? req.params.requestId : "";
    const result = await startOperatorCollection(requestId, req.user.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Collection started successfully",
      data: result,
    });
  },
);

export const retryAdminRequestNotificationsController: RequestHandler =
  catchAsync(async (req, res) => {
    const count = await retryAdminRequestNotifications(
      typeof req.params.requestId === "string" ? req.params.requestId : "",
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Pending notifications processed",
      data: { deliveredCount: count },
    });
  });
