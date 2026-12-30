import { Router } from "express";
import {
  verifyAdmin,
  verifyCustomer,
  verifyToken,
} from "../middleware/auth-guards.js";
import { imageUpload, optionalImageUpload } from "../middleware/image-upload.js";
import {
  createCollectionRequestController,
  getAdminCollectionRequestController,
  listAdminCollectionRequestsController,
  previewCollectionRequestController,
  uploadCollectionRequestImageController,
} from "../modules/collection-request/collection-request.controller.js";
import {
  createAdminCollectionRequestRouter,
  createCollectionRequestRouter,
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
  getOperatorController,
  listOperatorsController,
  updateOperatorController,
} from "../modules/operator/operator.controller.js";
import { createOperatorRouter } from "../modules/operator/operator.routes.js";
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
  }),
);

router.use(
  "/admin/collection-requests",
  createAdminCollectionRequestRouter({
    verifyToken,
    verifyAdmin,
    listRequests: listAdminCollectionRequestsController,
    getRequest: getAdminCollectionRequestController,
  }),
);

export default router;
