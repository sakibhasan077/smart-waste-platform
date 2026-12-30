import type { RequestHandler } from "express";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import {
  createServiceArea,
  getActiveServiceAreas,
  listServiceAreas,
  updateServiceArea,
} from "./service-area.service.js";

export const createServiceAreaController: RequestHandler = catchAsync(
  async (req, res) => {
    const serviceArea = await createServiceArea(req.body);
    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: "Service area created successfully",
      data: serviceArea,
    });
  },
);

export const listServiceAreasController: RequestHandler = catchAsync(
  async (req, res) => {
    const result = await listServiceAreas(req.query);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Service areas retrieved successfully",
      data: result,
    });
  },
);

export const updateServiceAreaController: RequestHandler = catchAsync(
  async (req, res) => {
    const areaId =
      typeof req.params.areaId === "string" ? req.params.areaId : "";
    const serviceArea = await updateServiceArea(areaId, req.body);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Service area updated successfully",
      data: serviceArea,
    });
  },
);

export const getActiveServiceAreasController: RequestHandler = catchAsync(
  async (_req, res) => {
    const serviceAreas = await getActiveServiceAreas();
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Active service areas retrieved successfully",
      data: serviceAreas,
    });
  },
);
