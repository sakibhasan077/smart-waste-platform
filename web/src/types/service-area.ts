export type ServiceAreaStatus = "active" | "inactive";

export interface ServiceArea {
  _id: string;
  name: string;
  cityOrDistrict: string;
  description: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface PublicServiceArea {
  _id: string;
  name: string;
  cityOrDistrict: string;
  description: string;
}

export interface ServiceAreaPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ServiceAreaListResult {
  serviceAreas: ServiceArea[];
  pagination: ServiceAreaPagination;
}

export interface ServiceAreaListParams {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
}

export interface CreateServiceAreaPayload {
  name: string;
  cityOrDistrict: string;
  description: string;
  isActive: boolean;
}

export interface UpdateServiceAreaPayload {
  name: string;
  cityOrDistrict: string;
  description: string;
  isActive: boolean;
}

export type ServiceAreaApiResponse<T> =
  | {
      success: true;
      message: string;
      data: T;
    }
  | {
      success: false;
      message: string;
    };

export type ServiceAreaMutationResult =
  | {
      success: true;
      message: string;
      data: ServiceArea;
    }
  | {
      success: false;
      message: string;
    };
