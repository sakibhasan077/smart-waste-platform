import { operatorAuthGateway } from "./operator.auth-instance.js";
import { createOperatorService } from "./operator.service.js";

export const operatorService = createOperatorService({
  auth: operatorAuthGateway,
});

export const createOperator = operatorService.createOperator;
export const convertCustomer = operatorService.convertCustomer;
export const listOperators = operatorService.listOperators;
export const getOperator = operatorService.getOperator;
export const updateOperator = operatorService.updateOperator;
export const deactivateOperator = operatorService.deactivateOperator;
