import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import AppError from "../../errors/AppError.js";
import ServiceAreaModel from "./service-area.model.js";
import {
  createServiceAreaService,
  getActiveServiceAreasService,
  listServiceAreasService,
  updateServiceAreaService,
} from "./service-area.service.js";
import type {
  ServiceArea,
  ServiceAreaDocument,
  ServiceAreaListFilter,
  ServiceAreaListFindOptions,
} from "./service-area.interface.js";

const areaId = "507f1f77bcf86cd799439011";
const otherAreaId = "507f1f77bcf86cd799439012";
const duplicateMessage =
  "A service area with this name already exists in this city or district";
const adminListFields =
  "_id name cityOrDistrict description isActive createdAt updatedAt";
const publicListFields = "_id name cityOrDistrict description";
const expectedSort = { createdAt: -1, _id: -1 } as const;

const baseInput = {
  name: "  Dhanmondi  ",
  cityOrDistrict: "  Dhaka  ",
  description: "  Residential area  ",
};

const assertAppError = async (
  action: Promise<unknown>,
  statusCode: number,
  message?: string | RegExp,
): Promise<AppError> => {
  let caught: unknown;
  try {
    await action;
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof AppError, "expected an AppError");
  assert.equal(caught.statusCode, statusCode);
  if (typeof message === "string") {
    assert.equal(caught.message, message);
  } else if (message instanceof RegExp) {
    assert.match(caught.message, message);
  }
  return caught;
};

const makeArea = (
  overrides: Partial<ServiceArea> = {},
  id = areaId,
): ServiceAreaDocument => {
  const area = new ServiceAreaModel({
    name: "Dhanmondi",
    cityOrDistrict: "Dhaka",
    description: "Residential area",
    isActive: true,
    ...overrides,
  });
  area._id = new mongoose.Types.ObjectId(id);
  area.createdAt = new Date("2026-01-01T00:00:00.000Z");
  area.updatedAt = new Date("2026-01-01T00:00:00.000Z");
  return area;
};

const createDependencies = (
  overrides: Partial<{
    findDuplicate: (
      normalizedName: string,
      normalizedCityOrDistrict: string,
    ) => Promise<unknown | null>;
    saveServiceArea: (area: ServiceArea) => Promise<ServiceAreaDocument>;
  }> = {},
) => ({
  findDuplicate: async () => null,
  saveServiceArea: async (area: ServiceArea) => {
    const document = new ServiceAreaModel(area);
    document._id = new mongoose.Types.ObjectId(areaId);
    document.createdAt = new Date("2026-01-01T00:00:00.000Z");
    document.updatedAt = new Date("2026-01-01T00:00:00.000Z");
    return document;
  },
  ...overrides,
});

const createInMemoryCreateDependencies = () => {
  const areas = new Map<string, ServiceAreaDocument>();
  const reserved = new Set<string>();

  const findDuplicate = async (
    normalizedName: string,
    normalizedCityOrDistrict: string,
  ): Promise<unknown | null> =>
    areas.get(`${normalizedName}::${normalizedCityOrDistrict}`) ?? null;

  const saveServiceArea = async (
    area: ServiceArea,
  ): Promise<ServiceAreaDocument> => {
    const key = `${area.normalizedName}::${area.normalizedCityOrDistrict}`;
    if (areas.has(key) || reserved.has(key)) {
      throw Object.assign(new Error("E11000 duplicate key error"), {
        code: 11000,
      });
    }
    reserved.add(key);
    try {
      const document = new ServiceAreaModel(area);
      await document.validate();
      document._id = new mongoose.Types.ObjectId();
      document.createdAt = new Date();
      document.updatedAt = new Date();
      areas.set(key, document);
      return document;
    } catch (error) {
      reserved.delete(key);
      throw error;
    }
  };

  return { areas, findDuplicate, saveServiceArea };
};

const createUpdateDependencies = (
  overrides: Partial<{
    findServiceAreaById: (id: string) => Promise<ServiceAreaDocument | null>;
    findDuplicate: (
      normalizedName: string,
      normalizedCityOrDistrict: string,
      excludeId: string,
    ) => Promise<unknown | null>;
    saveServiceArea: (
      area: ServiceAreaDocument,
    ) => Promise<ServiceAreaDocument>;
  }> = {},
) => ({
  findServiceAreaById: async () => makeArea(),
  findDuplicate: async () => null,
  saveServiceArea: async (area: ServiceAreaDocument) => area,
  ...overrides,
});

const createListDependencies = (
  areas: ServiceAreaDocument[],
  total = areas.length,
) => {
  const calls: {
    find: Array<{
      filter: ServiceAreaListFilter;
      options: ServiceAreaListFindOptions;
    }>;
    count: ServiceAreaListFilter[];
  } = { find: [], count: [] };

  return {
    calls,
    dependencies: {
      findServiceAreas: async (
        filter: ServiceAreaListFilter,
        options: ServiceAreaListFindOptions,
      ) => {
        calls.find.push({ filter, options });
        return areas;
      },
      countServiceAreas: async (filter: ServiceAreaListFilter) => {
        calls.count.push(filter);
        return total;
      },
    },
  };
};

test("service area model defaults active status and normalizes identity fields", async () => {
  const area = new ServiceAreaModel({
    name: "  Dhan  mondi  ",
    cityOrDistrict: "  Dhaka  ",
    description: "  Residential area  ",
  });

  await area.validate();

  assert.equal(area.name, "Dhan  mondi");
  assert.equal(area.cityOrDistrict, "Dhaka");
  assert.equal(area.description, "Residential area");
  assert.equal(area.isActive, true);
  assert.equal(area.normalizedName, "dhan mondi");
  assert.equal(area.normalizedCityOrDistrict, "dhaka");
  assert.equal(ServiceAreaModel.collection.collectionName, "serviceAreas");
});

test("service area model validates required fields and maximum lengths", async () => {
  const validArea = new ServiceAreaModel({
    name: "A".repeat(100),
    cityOrDistrict: "B".repeat(100),
    description: "C".repeat(300),
    isActive: false,
  });
  await validArea.validate();
  assert.equal(validArea.isActive, false);

  const invalidAreas = [
    { cityOrDistrict: "Dhaka", description: "Area" },
    { name: "Dhanmondi", description: "Area" },
    { name: "Dhanmondi", cityOrDistrict: "Dhaka" },
    {
      name: "   ",
      cityOrDistrict: "Dhaka",
      description: "Area",
    },
    {
      name: "A".repeat(101),
      cityOrDistrict: "Dhaka",
      description: "Area",
    },
    {
      name: "Dhanmondi",
      cityOrDistrict: "B".repeat(101),
      description: "Area",
    },
    {
      name: "Dhanmondi",
      cityOrDistrict: "Dhaka",
      description: "C".repeat(301),
    },
  ];

  for (const input of invalidAreas) {
    const area = new ServiceAreaModel(input);
    await assert.rejects(area.validate());
  }
});

test("service area model defines composite unique and active listing indexes", () => {
  const indexes = ServiceAreaModel.schema.indexes();
  const uniqueIndex = indexes.find(
    ([fields]) =>
      fields.normalizedName === 1 && fields.normalizedCityOrDistrict === 1,
  );

  assert.ok(uniqueIndex, "expected normalized name/city unique index");
  assert.equal(uniqueIndex[1].unique, true);
  assert.equal(uniqueIndex[1].name, "unique_service_area_name_city");

  const activeIndex = indexes.find(
    ([fields]) => fields.isActive === 1 && fields.createdAt === -1,
  );
  assert.ok(activeIndex, "expected active/createdAt index");
});

test("service area creation trims fields, defaults active, and returns safe fields", async () => {
  let savedArea: ServiceArea | undefined;
  const service = createServiceAreaService(
    createDependencies({
      saveServiceArea: async (area) => {
        savedArea = area;
        const document = new ServiceAreaModel(area);
        document._id = new mongoose.Types.ObjectId(areaId);
        document.createdAt = new Date("2026-01-01T00:00:00.000Z");
        document.updatedAt = new Date("2026-01-01T00:00:00.000Z");
        return document;
      },
    }),
  );

  const created = await service(baseInput);

  assert.deepEqual(savedArea, {
    name: "Dhanmondi",
    cityOrDistrict: "Dhaka",
    description: "Residential area",
    isActive: true,
    normalizedName: "dhanmondi",
    normalizedCityOrDistrict: "dhaka",
  });
  assert.deepEqual(created, {
    _id: areaId,
    name: "Dhanmondi",
    cityOrDistrict: "Dhaka",
    description: "Residential area",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  });
  assert.equal("normalizedName" in created, false);
  assert.equal("normalizedCityOrDistrict" in created, false);
});

test("service area creation accepts explicit inactive status and maximum lengths", async () => {
  const service = createServiceAreaService(createDependencies());
  const created = await service({
    name: "A".repeat(100),
    cityOrDistrict: "B".repeat(100),
    description: "C".repeat(300),
    isActive: false,
  });

  assert.equal(created.isActive, false);
  assert.equal(created.name.length, 100);
  assert.equal(created.cityOrDistrict.length, 100);
  assert.equal(created.description.length, 300);
});

test("service area creation rejects invalid and unsupported input before persistence", async () => {
  let duplicateCalls = 0;
  let saveCalls = 0;
  const service = createServiceAreaService(
    createDependencies({
      findDuplicate: async () => {
        duplicateCalls += 1;
        return null;
      },
      saveServiceArea: async (area) => {
        saveCalls += 1;
        return makeArea(area);
      },
    }),
  );

  const invalidInputs: unknown[] = [
    null,
    "Dhanmondi",
    [],
    { ...baseInput, extra: "value" },
    { cityOrDistrict: "Dhaka", description: "Area" },
    { name: "Dhanmondi", description: "Area" },
    { name: "Dhanmondi", cityOrDistrict: "Dhaka" },
    { ...baseInput, name: "   " },
    { ...baseInput, cityOrDistrict: "   " },
    { ...baseInput, description: "   " },
    { ...baseInput, name: 5 },
    { ...baseInput, cityOrDistrict: null },
    { ...baseInput, description: {} },
    { ...baseInput, name: "A".repeat(101) },
    { ...baseInput, cityOrDistrict: "B".repeat(101) },
    { ...baseInput, description: "C".repeat(301) },
    { ...baseInput, isActive: "true" },
    { ...baseInput, isActive: 1 },
    { ...baseInput, isActive: null },
  ];

  for (const input of invalidInputs) {
    await assertAppError(service(input), 400);
  }

  assert.equal(duplicateCalls, 0);
  assert.equal(saveCalls, 0);
});

test("service area creation rejects a duplicate name within the same city or district", async () => {
  let duplicateArgs: unknown[] | undefined;
  let saveCalls = 0;
  const service = createServiceAreaService(
    createDependencies({
      findDuplicate: async (normalizedName, normalizedCityOrDistrict) => {
        duplicateArgs = [normalizedName, normalizedCityOrDistrict];
        return { _id: "existing-area" };
      },
      saveServiceArea: async (area) => {
        saveCalls += 1;
        return makeArea(area);
      },
    }),
  );

  await assertAppError(
    service({
      name: "  DHAN  MONDI  ",
      cityOrDistrict: " dhaka ",
      description: "Residential area",
    }),
    409,
    duplicateMessage,
  );

  assert.deepEqual(duplicateArgs, ["dhan mondi", "dhaka"]);
  assert.equal(saveCalls, 0);
});

test("service area creation allows the same name in different cities or districts", async () => {
  const dependencies = createInMemoryCreateDependencies();
  const service = createServiceAreaService(dependencies);

  const first = await service({
    name: "Green Town",
    cityOrDistrict: "Dhaka",
    description: "First city",
  });
  const second = await service({
    name: "  green   town ",
    cityOrDistrict: "  Chattogram  ",
    description: "Second city",
  });

  assert.notEqual(first._id, second._id);
  assert.equal(dependencies.areas.size, 2);

  await assertAppError(
    service({
      name: "GREEN TOWN",
      cityOrDistrict: "chattogram",
      description: "Duplicate in second city",
    }),
    409,
    duplicateMessage,
  );
  assert.equal(dependencies.areas.size, 2);
});

test("service area creation prevents concurrent duplicates through the unique constraint", async () => {
  const dependencies = createInMemoryCreateDependencies();
  const service = createServiceAreaService(dependencies);

  const results = await Promise.allSettled([
    service(baseInput),
    service(baseInput),
  ]);

  const fulfilled = results.filter((result) => result.status === "fulfilled");
  const rejected = results.filter((result) => result.status === "rejected");
  assert.equal(fulfilled.length, 1);
  assert.equal(rejected.length, 1);

  const reason = (rejected[0] as PromiseRejectedResult).reason;
  assert.ok(reason instanceof AppError);
  assert.equal(reason.statusCode, 409);
  assert.equal(reason.message, duplicateMessage);
  assert.equal(dependencies.areas.size, 1);
});

test("service area creation maps database and duplicate-key failures safely", async (t) => {
  await t.test("duplicate lookup failure returns safe 500", async () => {
    let saveCalls = 0;
    const service = createServiceAreaService(
      createDependencies({
        findDuplicate: async () => {
          throw new Error("database details must not escape");
        },
        saveServiceArea: async (area) => {
          saveCalls += 1;
          return makeArea(area);
        },
      }),
    );

    await assertAppError(
      service(baseInput),
      500,
      "Failed to create service area",
    );
    assert.equal(saveCalls, 0);
  });

  await t.test("generic save failure returns safe 500", async () => {
    const service = createServiceAreaService(
      createDependencies({
        saveServiceArea: async () => {
          throw new Error("database details must not escape");
        },
      }),
    );

    await assertAppError(
      service(baseInput),
      500,
      "Failed to create service area",
    );
  });

  await t.test("duplicate-key save failure returns 409", async () => {
    const service = createServiceAreaService(
      createDependencies({
        saveServiceArea: async () => {
          throw Object.assign(new Error("E11000 duplicate key error"), {
            code: 11000,
          });
        },
      }),
    );

    await assertAppError(service(baseInput), 409, duplicateMessage);
  });
});

test("service area update validates partial fields, recomputes normalized identity, and returns safe fields", async () => {
  const existing = makeArea();
  const duplicateArgs: unknown[] = [];
  let savedArea: ServiceAreaDocument | undefined;
  const service = updateServiceAreaService(
    createUpdateDependencies({
      findServiceAreaById: async () => existing,
      findDuplicate: async (
        normalizedName,
        normalizedCityOrDistrict,
        excludeId,
      ) => {
        duplicateArgs.push(normalizedName, normalizedCityOrDistrict, excludeId);
        return null;
      },
      saveServiceArea: async (area) => {
        savedArea = area;
        return area;
      },
    }),
  );

  const updated = await service(areaId, {
    name: "  New Name  ",
    cityOrDistrict: "  Chattogram  ",
    description: "  Updated description  ",
    isActive: false,
  });

  assert.equal(updated.name, "New Name");
  assert.equal(updated.cityOrDistrict, "Chattogram");
  assert.equal(updated.description, "Updated description");
  assert.equal(updated.isActive, false);
  assert.deepEqual(duplicateArgs, ["new name", "chattogram", areaId]);
  assert.equal(savedArea?.normalizedName, "new name");
  assert.equal(savedArea?.normalizedCityOrDistrict, "chattogram");
  assert.equal("normalizedName" in updated, false);
  assert.equal("normalizedCityOrDistrict" in updated, false);
});

test("service area update preserves omitted fields and combines partial identity values", async (t) => {
  await t.test("name-only update keeps existing city", async () => {
    const existing = makeArea({
      name: "Old Name",
      cityOrDistrict: "Dhaka",
    });
    const duplicateArgs: unknown[] = [];
    const service = updateServiceAreaService(
      createUpdateDependencies({
        findServiceAreaById: async () => existing,
        findDuplicate: async (
          normalizedName,
          normalizedCityOrDistrict,
          excludeId,
        ) => {
          duplicateArgs.push(normalizedName, normalizedCityOrDistrict, excludeId);
          return null;
        },
      }),
    );

    const updated = await service(areaId, { name: "  Updated Name  " });

    assert.equal(updated.name, "Updated Name");
    assert.equal(updated.cityOrDistrict, "Dhaka");
    assert.equal(updated.description, "Residential area");
    assert.deepEqual(duplicateArgs, ["updated name", "dhaka", areaId]);
  });

  await t.test("city-only update keeps existing name", async () => {
    const existing = makeArea({
      name: "Dhanmondi",
      cityOrDistrict: "Dhaka",
    });
    const duplicateArgs: unknown[] = [];
    const service = updateServiceAreaService(
      createUpdateDependencies({
        findServiceAreaById: async () => existing,
        findDuplicate: async (
          normalizedName,
          normalizedCityOrDistrict,
          excludeId,
        ) => {
          duplicateArgs.push(normalizedName, normalizedCityOrDistrict, excludeId);
          return null;
        },
      }),
    );

    const updated = await service(areaId, { cityOrDistrict: "Sylhet" });

    assert.equal(updated.name, "Dhanmondi");
    assert.equal(updated.cityOrDistrict, "Sylhet");
    assert.deepEqual(duplicateArgs, ["dhanmondi", "sylhet", areaId]);
  });

  await t.test("status and description updates skip duplicate lookup", async () => {
    const existing = makeArea();
    let saveCalls = 0;
    let duplicateCalls = 0;
    const service = updateServiceAreaService(
      createUpdateDependencies({
        findServiceAreaById: async () => existing,
        findDuplicate: async () => {
          duplicateCalls += 1;
          return null;
        },
        saveServiceArea: async (area) => {
          saveCalls += 1;
          return area;
        },
      }),
    );

    const updated = await service(areaId, {
      description: "  New description  ",
      isActive: false,
    });

    assert.equal(updated.description, "New description");
    assert.equal(updated.isActive, false);
    assert.equal(updated.name, "Dhanmondi");
    assert.equal(duplicateCalls, 0);
    assert.equal(saveCalls, 1);
  });
});

test("service area update rejects duplicates within the same city or district", async () => {
  let saveCalls = 0;
  const service = updateServiceAreaService(
    createUpdateDependencies({
      findDuplicate: async () => ({ _id: otherAreaId }),
      saveServiceArea: async (area) => {
        saveCalls += 1;
        return area;
      },
    }),
  );

  await assertAppError(
    service(areaId, { name: "Duplicate Area" }),
    409,
    duplicateMessage,
  );
  assert.equal(saveCalls, 0);
});

test("service area update allows changing city or district for the same name", async () => {
  const existing = makeArea({
    name: "Green Town",
    cityOrDistrict: "Dhaka",
  });
  const duplicateArgs: unknown[] = [];
  const service = updateServiceAreaService(
    createUpdateDependencies({
      findServiceAreaById: async () => existing,
      findDuplicate: async (
        normalizedName,
        normalizedCityOrDistrict,
        excludeId,
      ) => {
        duplicateArgs.push(normalizedName, normalizedCityOrDistrict, excludeId);
        return null;
      },
    }),
  );

  const updated = await service(areaId, { cityOrDistrict: "Khulna" });

  assert.equal(updated.name, "Green Town");
  assert.equal(updated.cityOrDistrict, "Khulna");
  assert.deepEqual(duplicateArgs, ["green town", "khulna", areaId]);
});

test("service area update validates IDs, missing records, and input before lookup", async (t) => {
  await t.test("invalid IDs return 400 without lookup", async () => {
    let lookupCalls = 0;
    const service = updateServiceAreaService(
      createUpdateDependencies({
        findServiceAreaById: async () => {
          lookupCalls += 1;
          return makeArea();
        },
      }),
    );

    for (const invalidId of ["not-an-object-id", "abcdefghijkl", ""]) {
      await assertAppError(
        service(invalidId, { name: "Updated" }),
        400,
        "Invalid service area ID",
      );
    }
    assert.equal(lookupCalls, 0);
  });

  await t.test("valid but missing area returns 404", async () => {
    const service = updateServiceAreaService(
      createUpdateDependencies({ findServiceAreaById: async () => null }),
    );
    await assertAppError(
      service(areaId, { name: "Updated" }),
      404,
      "Service area not found",
    );
  });

  await t.test("invalid updates return 400 before lookup", async () => {
    let lookupCalls = 0;
    const service = updateServiceAreaService(
      createUpdateDependencies({
        findServiceAreaById: async () => {
          lookupCalls += 1;
          return makeArea();
        },
      }),
    );

    const invalidUpdates: unknown[] = [
      {},
      null,
      [],
      { name: "   " },
      { name: 1 },
      { name: "A".repeat(101) },
      { cityOrDistrict: "" },
      { cityOrDistrict: null },
      { cityOrDistrict: "B".repeat(101) },
      { description: "   " },
      { description: {} },
      { description: "C".repeat(301) },
      { isActive: "false" },
      { isActive: 1 },
      { isActive: null },
      { normalizedName: "hidden" },
      { normalizedCityOrDistrict: "hidden" },
      { _id: otherAreaId },
      { unexpected: "value" },
    ];

    for (const input of invalidUpdates) {
      await assertAppError(service(areaId, input), 400);
    }
    assert.equal(lookupCalls, 0);
  });
});

test("service area update maps lookup, duplicate lookup, and save failures safely", async (t) => {
  await t.test("lookup failure returns safe 500", async () => {
    const service = updateServiceAreaService(
      createUpdateDependencies({
        findServiceAreaById: async () => {
          throw new Error("database details must not escape");
        },
      }),
    );
    await assertAppError(
      service(areaId, { name: "Updated" }),
      500,
      "Failed to update service area",
    );
  });

  await t.test("duplicate lookup failure returns safe 500 without saving", async () => {
    let saveCalls = 0;
    const service = updateServiceAreaService(
      createUpdateDependencies({
        findDuplicate: async () => {
          throw new Error("database details must not escape");
        },
        saveServiceArea: async (area) => {
          saveCalls += 1;
          return area;
        },
      }),
    );
    await assertAppError(
      service(areaId, { name: "Updated" }),
      500,
      "Failed to update service area",
    );
    assert.equal(saveCalls, 0);
  });

  await t.test("generic save failure returns safe 500", async () => {
    const service = updateServiceAreaService(
      createUpdateDependencies({
        saveServiceArea: async () => {
          throw new Error("database details must not escape");
        },
      }),
    );
    await assertAppError(
      service(areaId, { name: "Updated" }),
      500,
      "Failed to update service area",
    );
  });

  await t.test("duplicate-key save failure returns 409", async () => {
    const service = updateServiceAreaService(
      createUpdateDependencies({
        saveServiceArea: async () => {
          throw Object.assign(new Error("E11000 duplicate key error"), {
            code: 11000,
          });
        },
      }),
    );
    await assertAppError(
      service(areaId, { name: "Updated" }),
      409,
      duplicateMessage,
    );
  });
});

test("service area admin list applies defaults, newest-first sorting, and pagination metadata", async () => {
  const active = makeArea({ name: "Active Area" }, areaId);
  const inactive = makeArea(
    { name: "Inactive Area", isActive: false },
    otherAreaId,
  );
  const { calls, dependencies } = createListDependencies([active, inactive], 2);
  const service = listServiceAreasService(dependencies);

  const result = await service();

  assert.deepEqual(calls.find[0].filter, {});
  assert.deepEqual(calls.find[0].options, {
    fields: adminListFields,
    sort: expectedSort,
    skip: 0,
    limit: 10,
  });
  assert.deepEqual(calls.count, [{}]);
  assert.deepEqual(result.pagination, {
    page: 1,
    limit: 10,
    total: 2,
    totalPages: 1,
  });
  assert.equal(result.serviceAreas.length, 2);
  assert.equal(result.serviceAreas[0]._id, areaId);
  assert.equal(result.serviceAreas[0].isActive, true);
  assert.equal(result.serviceAreas[1]._id, otherAreaId);
  assert.equal(result.serviceAreas[1].isActive, false);
  assert.equal(
    result.serviceAreas[0].createdAt,
    "2026-01-01T00:00:00.000Z",
  );
  assert.equal("normalizedName" in result.serviceAreas[0], false);
  assert.equal("normalizedCityOrDistrict" in result.serviceAreas[0], false);
});

test("service area admin list parses search, status filter, and pagination", async () => {
  const { calls, dependencies } = createListDependencies([], 11);
  const service = listServiceAreasService(dependencies);

  const result = await service({
    page: "2",
    limit: "5",
    search: "  dhan.mondi [x]  ",
    isActive: "false",
  });

  const filter = calls.find[0].filter;
  assert.equal(filter.isActive, false);
  assert.deepEqual(filter.$or, [
    { name: { $regex: "dhan\\.mondi \\[x\\]", $options: "i" } },
    { cityOrDistrict: { $regex: "dhan\\.mondi \\[x\\]", $options: "i" } },
  ]);
  assert.deepEqual(calls.find[0].options, {
    fields: adminListFields,
    sort: expectedSort,
    skip: 5,
    limit: 5,
  });
  assert.deepEqual(result.pagination, {
    page: 2,
    limit: 5,
    total: 11,
    totalPages: 3,
  });
  assert.deepEqual(result.serviceAreas, []);
});

test("service area admin list trims blank search and accepts active filter and max limit", async () => {
  const { calls, dependencies } = createListDependencies([], 0);
  const service = listServiceAreasService(dependencies);

  const result = await service({
    search: "   ",
    isActive: "true",
    limit: "100",
  });

  assert.deepEqual(calls.find[0].filter, { isActive: true });
  assert.equal(Object.hasOwn(calls.find[0].filter, "$or"), false);
  assert.equal(calls.find[0].options.limit, 100);
  assert.equal(calls.find[0].options.skip, 0);
  assert.deepEqual(result.pagination, {
    page: 1,
    limit: 100,
    total: 0,
    totalPages: 0,
  });
});

test("service area admin list rejects invalid and unsupported query parameters", async () => {
  let findCalls = 0;
  let countCalls = 0;
  const service = listServiceAreasService({
    findServiceAreas: async () => {
      findCalls += 1;
      return [];
    },
    countServiceAreas: async () => {
      countCalls += 1;
      return 0;
    },
  });

  const invalidQueries: unknown[] = [
    null,
    [],
    { unsupported: "value" },
    { page: "0" },
    { page: "-1" },
    { page: "1.5" },
    { page: "abc" },
    { page: "1e2" },
    { page: ["1", "2"] },
    { limit: "0" },
    { limit: "-1" },
    { limit: "1.5" },
    { limit: "101" },
    { limit: "abc" },
    { limit: ["10"] },
    { search: 5 },
    { search: ["Dhaka"] },
    { isActive: "active" },
    { isActive: "TRUE" },
    { isActive: true },
    { isActive: ["true"] },
  ];

  for (const query of invalidQueries) {
    await assertAppError(service(query), 400);
  }

  assert.equal(findCalls, 0);
  assert.equal(countCalls, 0);
});

test("service area admin list maps dependency failures and malformed totals safely", async (t) => {
  await t.test("find failure returns safe 500", async () => {
    const service = listServiceAreasService({
      findServiceAreas: async () => {
        throw new Error("database details must not escape");
      },
      countServiceAreas: async () => 0,
    });
    await assertAppError(
      service(),
      500,
      "Failed to retrieve service areas",
    );
  });

  await t.test("count failure returns safe 500", async () => {
    const service = listServiceAreasService({
      findServiceAreas: async () => [],
      countServiceAreas: async () => {
        throw new Error("database details must not escape");
      },
    });
    await assertAppError(
      service(),
      500,
      "Failed to retrieve service areas",
    );
  });

  await t.test("invalid total returns safe 500", async () => {
    const { dependencies } = createListDependencies([], -1);
    const service = listServiceAreasService(dependencies);
    await assertAppError(
      service(),
      500,
      "Failed to retrieve service areas",
    );
  });
});

test("public service area listing queries only active areas and returns safe summaries", async () => {
  let receivedFilter: { isActive: true } | undefined;
  let receivedFields = "";
  const active = makeArea({ name: "Active Area" }, areaId);
  const inactive = makeArea(
    { name: "Inactive Area", isActive: false },
    otherAreaId,
  );
  const service = getActiveServiceAreasService({
    findActiveServiceAreas: async (filter, fields) => {
      receivedFilter = filter;
      receivedFields = fields;
      return [active, inactive];
    },
  });

  const areas = await service();

  assert.deepEqual(receivedFilter, { isActive: true });
  assert.equal(receivedFields, publicListFields);
  assert.equal(areas.length, 1);
  assert.deepEqual(areas[0], {
    _id: areaId,
    name: "Active Area",
    cityOrDistrict: "Dhaka",
    description: "Residential area",
  });
  assert.equal("isActive" in areas[0], false);
  assert.equal("normalizedName" in areas[0], false);
  assert.equal("normalizedCityOrDistrict" in areas[0], false);
});

test("public service area listing supports empty results and safe dependency failure", async (t) => {
  await t.test("returns an empty array when no active areas exist", async () => {
    const service = getActiveServiceAreasService({
      findActiveServiceAreas: async () => [],
    });
    assert.deepEqual(await service(), []);
  });

  await t.test("dependency failure returns safe 500", async () => {
    const service = getActiveServiceAreasService({
      findActiveServiceAreas: async () => {
        throw new Error("database details must not escape");
      },
    });
    await assertAppError(
      service(),
      500,
      "Failed to retrieve service areas",
    );
  });
});
