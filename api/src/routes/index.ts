import { Router } from "express";
import {
  verifyAdmin,
  verifyCustomer,
  verifyOperator,
  verifyToken,
} from "../middleware/auth-guards.js";
import { imageUpload, optionalImageUpload } from "../middleware/image-upload.js";
import {
  createCollectionRequestController,
  approveAdminCollectionRequestController,
  getAdminCollectionRequestController,
  getMyCollectionRequestController,
  getOperatorAssignmentController,
  listAdminCollectionRequestsController,
  listMyCollectionRequestsController,
  listOperatorAssignmentsController,
  previewCollectionRequestController,
  reassignAdminCollectionRequestController,
  rejectAdminCollectionRequestController,
  scheduleAdminCollectionRequestController,
  retryAdminRequestNotificationsController,
  startOperatorCollectionController,
  uploadCollectionRequestImageController,
} from "../modules/collection-request/collection-request.controller.js";
import {
  createAdminCollectionRequestRouter,
  createCollectionRequestRouter,
  createOperatorAssignmentRouter,
  createOperatorCollectionRequestRouter,
} from "../modules/collection-request/collection-request.routes.js";
import {
  createCategoryController,
  deleteCategoryController,
  getActiveCategoriesController,
  getAllCategoriesController,
  updateCategoryController,
} from "../modules/category/category.controller.js";
import {
  createCategoryRouter,
  createPublicCategoryRouter,
} from "../modules/category/category.routes.js";
import {
  convertCustomerController,
  createOperatorController,
  deactivateOperatorController,
  getOperatorController,
  listOperatorsController,
  updateOperatorController,
} from "../modules/operator/operator.controller.js";
import { createOperatorRouter } from "../modules/operator/operator.routes.js";
import {
  listNotificationsController,
  markAllNotificationsReadController,
  markNotificationReadController,
} from "../modules/notification/notification.controller.js";
import { createNotificationRouter } from "../modules/notification/notification.routes.js";
import {
  createServiceAreaController,
  getActiveServiceAreasController,
  listServiceAreasController,
  updateServiceAreaController,
} from "../modules/service-area/service-area.controller.js";
import {
  createPublicServiceAreaRouter,
  createServiceAreaRouter,
} from "../modules/service-area/service-area.routes.js";
const router = Router();

router.use(
  "/categories",
  createPublicCategoryRouter({
    getActiveCategories: getActiveCategoriesController,
  }),
);

router.use(
  "/admin/categories",
  createCategoryRouter({
    verifyToken,
    verifyAdmin,
    imageUpload,
    optionalImageUpload,
    createCategory: createCategoryController,
    deleteCategory: deleteCategoryController,
    updateCategory: updateCategoryController,
    getAllCategories: getAllCategoriesController,
  }),
);

router.use(
  "/admin/operators",
  createOperatorRouter({
    verifyToken,
    verifyAdmin,
    createOperator: createOperatorController,
    convertCustomer: convertCustomerController,
    listOperators: listOperatorsController,
    getOperator: getOperatorController,
    updateOperator: updateOperatorController,
    deactivateOperator: deactivateOperatorController,
  }),
);

router.use(
  "/service-areas",
  createPublicServiceAreaRouter({
    getActiveServiceAreas: getActiveServiceAreasController,
  }),
);

router.use(
  "/admin/service-areas",
  createServiceAreaRouter({
    verifyToken,
    verifyAdmin,
    createServiceArea: createServiceAreaController,
    listServiceAreas: listServiceAreasController,
    updateServiceArea: updateServiceAreaController,
  }),
);

router.use(
  "/collection-requests",
  createCollectionRequestRouter({
    verifyToken,
    verifyCustomer,
    imageUpload,
    previewRequest: previewCollectionRequestController,
    uploadImage: uploadCollectionRequestImageController,
    createRequest: createCollectionRequestController,
    listMyRequests: listMyCollectionRequestsController,
    getMyRequest: getMyCollectionRequestController,
  }),
);

router.use(
  "/admin/collection-requests",
  createAdminCollectionRequestRouter({
    verifyToken,
    verifyAdmin,
    listRequests: listAdminCollectionRequestsController,
    getRequest: getAdminCollectionRequestController,
    approveRequest: approveAdminCollectionRequestController,
    scheduleRequest: scheduleAdminCollectionRequestController,
    reassignRequest: reassignAdminCollectionRequestController,
    rejectRequest: rejectAdminCollectionRequestController,
    retryNotifications: retryAdminRequestNotificationsController,
  }),
);

router.use(
  "/operator/collection-requests",
  createOperatorCollectionRequestRouter({
    verifyToken,
    verifyOperator,
    startCollection: startOperatorCollectionController,
  }),
);

router.use(
  "/operator/assignments",
  createOperatorAssignmentRouter({
    verifyToken,
    verifyOperator,
    listAssignments: listOperatorAssignmentsController,
    getAssignment: getOperatorAssignmentController,
  }),
);

router.use(
  "/notifications",
  createNotificationRouter({
    verifyToken,
    list: listNotificationsController,
    markRead: markNotificationReadController,
    markAllRead: markAllNotificationsReadController,
  }),
);

export default router;
