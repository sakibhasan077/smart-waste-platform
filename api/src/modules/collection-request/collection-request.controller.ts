import type { RequestHandler } from "express";
import AppError from "../../errors/AppError.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import { ERROR_CODES } from "./collection-request.constants.js";
import { uploadWasteImage } from "./collection-request.image.service.js";
import {
  createCollectionRequest,
  getAdminCollectionRequest,
  listAdminCollectionRequests,
  previewCollectionRequest,
} from "./collection-request.service.js";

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
