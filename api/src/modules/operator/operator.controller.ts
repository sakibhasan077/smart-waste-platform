import type { Request, RequestHandler } from "express";
import AppError from "../../errors/AppError.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import {
  convertCustomer,
  deactivateOperator,
  createOperator,
  getOperator,
  listOperators,
  updateOperator,
} from "./operator.service.instance.js";

const getAuthHeaders = (req: Request): Headers => {
  const authorization = req.get("authorization");
  if (!authorization || !/^Bearer\s+\S+$/i.test(authorization)) {
    throw new AppError(401, "Authentication required");
  }
  return new Headers({ authorization });
};

const getOperatorIdParam = (req: Request): string => {
  const operatorId = req.params.operatorId;
  if (typeof operatorId !== "string" || !operatorId.trim()) {
    throw new AppError(400, "operatorId is required");
  }
  return operatorId;
};

export const createOperatorController: RequestHandler = catchAsync(
  async (req, res) => {
    const headers = getAuthHeaders(req);
    const operator = await createOperator(headers, req.body);
    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: "Operator created successfully",
      data: operator,
    });
  },
);

export const convertCustomerController: RequestHandler = catchAsync(
  async (req, res) => {
    const headers = getAuthHeaders(req);
    const operator = await convertCustomer(headers, req.body);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Customer converted to Operator successfully",
      data: operator,
    });
  },
);

export const listOperatorsController: RequestHandler = catchAsync(
  async (req, res) => {
    const headers = getAuthHeaders(req);
    const result = await listOperators(headers, req.query);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Operators retrieved successfully",
      data: result,
    });
  },
);

export const getOperatorController: RequestHandler = catchAsync(
  async (req, res) => {
    const headers = getAuthHeaders(req);
    const operator = await getOperator(headers, getOperatorIdParam(req));
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Operator retrieved successfully",
      data: operator,
    });
  },
);

export const updateOperatorController: RequestHandler = catchAsync(
  async (req, res) => {
    const headers = getAuthHeaders(req);
    const operator = await updateOperator(
      headers,
      getOperatorIdParam(req),
      req.body,
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Operator updated successfully",
      data: operator,
    });
  },
);

export const deactivateOperatorController: RequestHandler = catchAsync(
  async (req, res) => {
    const headers = getAuthHeaders(req);
    const operator = await deactivateOperator(
      headers,
      getOperatorIdParam(req),
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Operator deactivated successfully",
      data: operator,
    });
  },
);
