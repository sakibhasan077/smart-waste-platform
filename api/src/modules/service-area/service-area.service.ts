import mongoose from "mongoose";
import AppError from "../../errors/AppError.js";
import ServiceAreaModel from "./service-area.model.js";
import type {
  ServiceArea,
  ServiceAreaAdminResponse,
  ServiceAreaCreateInput,
  ServiceAreaDocument,
  ServiceAreaListFilter,
  ServiceAreaListFindOptions,
  ServiceAreaListQuery,
  ServiceAreaListResult,
  ServiceAreaPublicResponse,
  ServiceAreaUpdateInput,
} from "./service-area.interface.js";
import { escapeRegex, normalizeServiceAreaText } from "./service-area.utils.js";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIST_LIMIT = 100;
const MAX_NAME_LENGTH = 100;
const MAX_CITY_OR_DISTRICT_LENGTH = 100;
const MAX_DESCRIPTION_LENGTH = 300;
const ADMIN_LIST_FIELDS =
  "_id name cityOrDistrict description isActive createdAt updatedAt";
const PUBLIC_LIST_FIELDS = "_id name cityOrDistrict description";
const ADMIN_LIST_SORT = { createdAt: -1, _id: -1 } as const;
const DUPLICATE_MESSAGE =
  "A service area with this name already exists in this city or district";

const SERVICE_AREA_FIELDS = new Set([
  "name",
  "cityOrDistrict",
  "description",
  "isActive",
]);
const LIST_QUERY_FIELDS = new Set(["page", "limit", "search", "isActive"]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const rejectUnsupportedFields = (
  input: Record<string, unknown>,
  allowedFields: Set<string>,
  label: string,
): void => {
  for (const field of Object.keys(input)) {
    if (!allowedFields.has(field)) {
      throw new AppError(400, `Unsupported ${label} field: ${field}`);
    }
  }
};

const normalizeRequiredText = (
  value: unknown,
  field: string,
  maxLength: number,
): string => {
  if (typeof value !== "string" || !value.trim()) {
    throw new AppError(400, `${field} is required`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new AppError(400, `${field} must be at most ${maxLength} characters`);
  }
  return trimmed;
};

const normalizeIsActive = (value: unknown): boolean => {
  if (typeof value !== "boolean") {
    throw new AppError(400, "isActive must be a boolean");
  }
  return value;
};

const normalizeCreateInput = (input: unknown): ServiceAreaCreateInput => {
  if (!isRecord(input)) {
    throw new AppError(400, "Service area details are required");
  }
  rejectUnsupportedFields(input, SERVICE_AREA_FIELDS, "service area");

  const name = normalizeRequiredText(input.name, "name", MAX_NAME_LENGTH);
  const cityOrDistrict = normalizeRequiredText(
    input.cityOrDistrict,
    "cityOrDistrict",
    MAX_CITY_OR_DISTRICT_LENGTH,
  );
  const description = normalizeRequiredText(
    input.description,
    "description",
    MAX_DESCRIPTION_LENGTH,
  );
  const isActive = Object.hasOwn(input, "isActive")
    ? normalizeIsActive(input.isActive)
    : true;

  return { name, cityOrDistrict, description, isActive };
};

const normalizeUpdateInput = (input: unknown): ServiceAreaUpdateInput => {
  if (!isRecord(input)) {
    throw new AppError(400, "Service area update details are required");
  }
  rejectUnsupportedFields(input, SERVICE_AREA_FIELDS, "service area");

  const update: ServiceAreaUpdateInput = {};

  if (Object.hasOwn(input, "name")) {
    update.name = normalizeRequiredText(input.name, "name", MAX_NAME_LENGTH);
  }
  if (Object.hasOwn(input, "cityOrDistrict")) {
    update.cityOrDistrict = normalizeRequiredText(
      input.cityOrDistrict,
      "cityOrDistrict",
      MAX_CITY_OR_DISTRICT_LENGTH,
    );
  }
  if (Object.hasOwn(input, "description")) {
    update.description = normalizeRequiredText(
      input.description,
      "description",
      MAX_DESCRIPTION_LENGTH,
    );
  }
  if (Object.hasOwn(input, "isActive")) {
    update.isActive = normalizeIsActive(input.isActive);
  }

  if (Object.keys(update).length === 0) {
    throw new AppError(400, "At least one service area field is required");
  }

  return update;
};

const isValidObjectId = (id: string): boolean =>
  mongoose.isValidObjectId(id) && /^[0-9a-fA-F]{24}$/.test(id);

const isDuplicateKeyError = (error: unknown): boolean => {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const candidate = error as { code?: unknown; cause?: unknown };
  if (candidate.code === 11000) {
    return true;
  }
  return (
    candidate.cause !== undefined && isDuplicateKeyError(candidate.cause)
  );
};

const toIsoString = (
  value: Date | string | undefined,
): string | undefined => {
  if (value === undefined) {
    return undefined;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
};

const toAdminResponse = (
  area: ServiceAreaDocument,
): ServiceAreaAdminResponse => ({
  _id: String(area._id),
  name: area.name,
  cityOrDistrict: area.cityOrDistrict,
  description: area.description,
  isActive: area.isActive,
  createdAt: toIsoString(area.createdAt),
  updatedAt: toIsoString(area.updatedAt),
});

const toPublicResponse = (
  area: ServiceAreaDocument,
): ServiceAreaPublicResponse => ({
  _id: String(area._id),
  name: area.name,
  cityOrDistrict: area.cityOrDistrict,
  description: area.description,
});

interface ServiceAreaCreateDependencies {
  findDuplicate: (
    normalizedName: string,
    normalizedCityOrDistrict: string,
  ) => Promise<unknown | null>;
  saveServiceArea: (area: ServiceArea) => Promise<ServiceAreaDocument>;
}

const defaultCreateDependencies: ServiceAreaCreateDependencies = {
  findDuplicate: (normalizedName, normalizedCityOrDistrict) =>
    ServiceAreaModel.exists({ normalizedName, normalizedCityOrDistrict }),
  saveServiceArea: (area) => ServiceAreaModel.create(area),
};

export const createServiceAreaService = (
  dependencies: ServiceAreaCreateDependencies = defaultCreateDependencies,
) => {
  return async (input: unknown): Promise<ServiceAreaAdminResponse> => {
    const areaInput = normalizeCreateInput(input);
    const normalizedName = normalizeServiceAreaText(areaInput.name);
    const normalizedCityOrDistrict = normalizeServiceAreaText(
      areaInput.cityOrDistrict,
    );

    let duplicate: unknown;
    try {
      duplicate = await dependencies.findDuplicate(
        normalizedName,
        normalizedCityOrDistrict,
      );
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(500, "Failed to create service area");
    }

    if (duplicate) {
      throw new AppError(409, DUPLICATE_MESSAGE);
    }

    const area: ServiceArea = {
      ...areaInput,
      normalizedName,
      normalizedCityOrDistrict,
    };

    try {
      const saved = await dependencies.saveServiceArea(area);
      return toAdminResponse(saved);
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new AppError(409, DUPLICATE_MESSAGE);
      }
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(500, "Failed to create service area");
    }
  };
};

export const createServiceArea = createServiceAreaService();

interface ServiceAreaUpdateDependencies {
  findServiceAreaById: (id: string) => Promise<ServiceAreaDocument | null>;
  findDuplicate: (
    normalizedName: string,
    normalizedCityOrDistrict: string,
    excludeId: string,
  ) => Promise<unknown | null>;
  saveServiceArea: (
    area: ServiceAreaDocument,
  ) => Promise<ServiceAreaDocument>;
}

const defaultUpdateDependencies: ServiceAreaUpdateDependencies = {
  findServiceAreaById: (id) => ServiceAreaModel.findById(id).exec(),
  findDuplicate: (normalizedName, normalizedCityOrDistrict, excludeId) =>
    ServiceAreaModel.exists({
      normalizedName,
      normalizedCityOrDistrict,
      _id: { $ne: excludeId },
    }),
  saveServiceArea: (area) => area.save(),
};

export const updateServiceAreaService = (
  dependencies: ServiceAreaUpdateDependencies = defaultUpdateDependencies,
) => {
  return async (
    areaId: string,
    input: unknown,
  ): Promise<ServiceAreaAdminResponse> => {
    if (!isValidObjectId(areaId)) {
      throw new AppError(400, "Invalid service area ID");
    }

    const update = normalizeUpdateInput(input);

    let area: ServiceAreaDocument | null;
    try {
      area = await dependencies.findServiceAreaById(areaId);
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(500, "Failed to update service area");
    }

    if (!area) {
      throw new AppError(404, "Service area not found");
    }

    const identityChanged =
      update.name !== undefined || update.cityOrDistrict !== undefined;
    let normalizedIdentity:
      | { normalizedName: string; normalizedCityOrDistrict: string }
      | undefined;

    if (identityChanged) {
      const normalizedName = normalizeServiceAreaText(
        update.name ?? area.name,
      );
      const normalizedCityOrDistrict = normalizeServiceAreaText(
        update.cityOrDistrict ?? area.cityOrDistrict,
      );

      let duplicate: unknown;
      try {
        duplicate = await dependencies.findDuplicate(
          normalizedName,
          normalizedCityOrDistrict,
          areaId,
        );
      } catch (error) {
        if (error instanceof AppError) {
          throw error;
        }
        throw new AppError(500, "Failed to update service area");
      }

      if (duplicate) {
        throw new AppError(409, DUPLICATE_MESSAGE);
      }

      normalizedIdentity = { normalizedName, normalizedCityOrDistrict };
    }

    try {
      area.set({
        ...update,
        ...(normalizedIdentity ?? {}),
      });
      const saved = await dependencies.saveServiceArea(area);
      return toAdminResponse(saved);
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new AppError(409, DUPLICATE_MESSAGE);
      }
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(500, "Failed to update service area");
    }
  };
};

export const updateServiceArea = updateServiceAreaService();

const parsePositiveInteger = (
  value: unknown,
  field: string,
  max?: number,
): number | undefined => {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string" && typeof value !== "number") {
    throw new AppError(400, `${field} must be a positive integer`);
  }
  const text = String(value).trim();
  if (!/^\d+$/.test(text)) {
    throw new AppError(400, `${field} must be a positive integer`);
  }
  const parsed = Number(text);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new AppError(400, `${field} must be a positive integer`);
  }
  if (max !== undefined && parsed > max) {
    throw new AppError(400, `${field} must not exceed ${max}`);
  }
  return parsed;
};

const normalizeListQuery = (query: unknown): ServiceAreaListQuery => {
  if (!isRecord(query)) {
    throw new AppError(400, "Invalid query parameters");
  }
  rejectUnsupportedFields(query, LIST_QUERY_FIELDS, "query");

  const page = parsePositiveInteger(query.page, "page") ?? DEFAULT_PAGE;
  const limit =
    parsePositiveInteger(query.limit, "limit", MAX_LIST_LIMIT) ??
    DEFAULT_LIMIT;

  let search: string | undefined;
  if (Object.hasOwn(query, "search")) {
    if (typeof query.search !== "string") {
      throw new AppError(400, "search must be a string");
    }
    const trimmed = query.search.trim();
    search = trimmed ? trimmed : undefined;
  }

  let isActive: boolean | undefined;
  if (Object.hasOwn(query, "isActive")) {
    if (query.isActive !== "true" && query.isActive !== "false") {
      throw new AppError(400, "isActive must be 'true' or 'false'");
    }
    isActive = query.isActive === "true";
  }

  return {
    page,
    limit,
    ...(search ? { search } : {}),
    ...(isActive !== undefined ? { isActive } : {}),
  };
};

const buildListFilter = (
  query: ServiceAreaListQuery,
): ServiceAreaListFilter => {
  const filter: ServiceAreaListFilter = {};

  if (query.isActive !== undefined) {
    filter.isActive = query.isActive;
  }

  if (query.search) {
    const pattern = escapeRegex(query.search);
    filter.$or = [
      { name: { $regex: pattern, $options: "i" } },
      { cityOrDistrict: { $regex: pattern, $options: "i" } },
    ];
  }

  return filter;
};

interface ServiceAreaListDependencies {
  findServiceAreas: (
    filter: ServiceAreaListFilter,
    options: ServiceAreaListFindOptions,
  ) => Promise<ServiceAreaDocument[]>;
  countServiceAreas: (filter: ServiceAreaListFilter) => Promise<number>;
}

const defaultListDependencies: ServiceAreaListDependencies = {
  findServiceAreas: (filter, options) =>
    ServiceAreaModel.find(filter)
      .select(options.fields)
      .sort(options.sort)
      .skip(options.skip)
      .limit(options.limit)
      .exec(),
  countServiceAreas: (filter) => ServiceAreaModel.countDocuments(filter).exec(),
};

export const listServiceAreasService = (
  dependencies: ServiceAreaListDependencies = defaultListDependencies,
) => {
  return async (query: unknown = {}): Promise<ServiceAreaListResult> => {
    const parsedQuery = normalizeListQuery(query);
    const filter = buildListFilter(parsedQuery);
    const options: ServiceAreaListFindOptions = {
      fields: ADMIN_LIST_FIELDS,
      sort: ADMIN_LIST_SORT,
      skip: (parsedQuery.page - 1) * parsedQuery.limit,
      limit: parsedQuery.limit,
    };

    let areas: ServiceAreaDocument[];
    let total: number;
    try {
      [areas, total] = await Promise.all([
        dependencies.findServiceAreas(filter, options),
        dependencies.countServiceAreas(filter),
      ]);
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(500, "Failed to retrieve service areas");
    }

    if (
      !Array.isArray(areas) ||
      !Number.isSafeInteger(total) ||
      total < 0
    ) {
      throw new AppError(500, "Failed to retrieve service areas");
    }

    const totalPages =
      total === 0 ? 0 : Math.ceil(total / parsedQuery.limit);

    return {
      serviceAreas: areas.map(toAdminResponse),
      pagination: {
        page: parsedQuery.page,
        limit: parsedQuery.limit,
        total,
        totalPages,
      },
    };
  };
};

export const listServiceAreas = listServiceAreasService();

interface ServiceAreaPublicListDependencies {
  findActiveServiceAreas: (
    filter: { isActive: true },
    fields: string,
  ) => Promise<ServiceAreaDocument[]>;
}

const defaultPublicListDependencies: ServiceAreaPublicListDependencies = {
  findActiveServiceAreas: (filter, fields) =>
    ServiceAreaModel.find(filter)
      .select(fields)
      .sort(ADMIN_LIST_SORT)
      .exec(),
};

export const getActiveServiceAreasService = (
  dependencies: ServiceAreaPublicListDependencies = defaultPublicListDependencies,
) => {
  return async (): Promise<ServiceAreaPublicResponse[]> => {
    let areas: ServiceAreaDocument[];
    try {
      areas = await dependencies.findActiveServiceAreas(
        { isActive: true },
        PUBLIC_LIST_FIELDS,
      );
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(500, "Failed to retrieve service areas");
    }

    if (!Array.isArray(areas)) {
      throw new AppError(500, "Failed to retrieve service areas");
    }

    return areas
      .filter((area) => area.isActive !== false)
      .map(toPublicResponse);
  };
};

export const getActiveServiceAreas = getActiveServiceAreasService();
