export interface Category {
  _id: string;
  name: string;
  description: string;
  image: string;
  pricePerKg: number;
  isActive: boolean;
}

export interface PublicCategory {
  _id: string;
  name: string;
  description: string;
  image: string;
  pricePerKg: number;
}

export type ApiResponse<T> =
  | {
      success: true;
      message: string;
      data: T;
    }
  | {
      success: false;
      message: string;
    };

export type CategoryCreateResult =
  | {
      success: true;
      message: string;
      data: Category;
    }
  | {
      success: false;
      message: string;
    };

export type CategoryUpdateResult =
  | {
      success: true;
      message: string;
      data: Category;
    }
  | {
      success: false;
      message: string;
    };

export type CategoryDeleteResult =
  | {
      success: true;
      message: string;
      data: Category;
    }
  | {
      success: false;
      message: string;
    };
