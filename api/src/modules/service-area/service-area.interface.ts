import type { HydratedDocument } from "mongoose";

export interface ServiceArea {
  name: string;
  cityOrDistrict: string;
  description: string;
  isActive: boolean;
  normalizedName: string;
  normalizedCityOrDistrict: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export type ServiceAreaDocument = HydratedDocument<ServiceArea>;

export interface ServiceAreaCreateInput {
  name: string;
  cityOrDistrict: string;
  description: string;
  isActive: boolean;
}

export interface ServiceAreaUpdateInput {
  name?: string;
  cityOrDistrict?: string;
  description?: string;
  isActive?: boolean;
}

export interface ServiceAreaAdminResponse {
  _id: string;
  name: string;
  cityOrDistrict: string;
  description: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ServiceAreaPublicResponse {
  _id: string;
  name: string;
  cityOrDistrict: string;
  description: string;
}

export interface ServiceAreaListQuery {
  page: number;
  limit: number;
  search?: string;
  isActive?: boolean;
}

export interface ServiceAreaPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ServiceAreaListResult {
  serviceAreas: ServiceAreaAdminResponse[];
  pagination: ServiceAreaPagination;
}

export interface ServiceAreaListFilter {
  isActive?: boolean;
  $or?: Array<
    | { name: { $regex: string; $options: "i" } }
    | { cityOrDistrict: { $regex: string; $options: "i" } }
  >;
}

export interface ServiceAreaListFindOptions {
  fields: string;
  sort: { createdAt: -1; _id: -1 };
  skip: number;
  limit: number;
}
