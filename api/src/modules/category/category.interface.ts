import type { HydratedDocument } from "mongoose";

export interface Category {
  name: string;
  description: string;
  image: string;
  pricePerKg: number;
  isActive: boolean;
}

export interface CategoryCreateInput {
  name: string;
  description: string;
  pricePerKg: number;
  isActive: boolean;
}

export type CategoryDocument = HydratedDocument<Category>;
