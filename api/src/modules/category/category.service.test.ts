import assert from "node:assert/strict";
import test from "node:test";
import AppError from "../../errors/AppError.js";
import CategoryModel from "./category.model.js";
import {
  createGetActiveCategoriesService,
  createGetAllCategoriesService,
  createCategoryService,
  createDeleteCategoryService,
  createUpdateCategoryService,
} from "./category.service.js";
import type { Category, CategoryDocument } from "./category.interface.js";

const imageBuffer = Buffer.from("validated-image-buffer");
const categoryInput = {
  name: "  Mixed Paper  ",
  description: "  Paper and cardboard  ",
  pricePerKg: "12.5",
};

const createDependencies = (
  overrides: Partial<{
    uploadImage: (buffer: Buffer) => Promise<string>;
    saveCategory: (category: Category) => Promise<CategoryDocument>;
  }> = {},
) => ({
  uploadImage: async () => "https://i.ibb.co/category-image.png",
  saveCategory: async (category: Category) => new CategoryModel(category),
  ...overrides,
});

test("category service uploads the image and saves a normalized category", async () => {
  let uploadedBuffer: Buffer | undefined;
  let savedCategory: Category | undefined;
  const service = createCategoryService(
    createDependencies({
      uploadImage: async (buffer) => {
        uploadedBuffer = buffer;
        return "https://i.ibb.co/category-image.png";
      },
      saveCategory: async (category) => {
        savedCategory = category;
        return new CategoryModel(category);
      },
    }),
  );

  const created = await service(categoryInput, imageBuffer);

  assert.equal(uploadedBuffer, imageBuffer);
  assert.equal(savedCategory?.name, "Mixed Paper");
  assert.equal(savedCategory?.description, "Paper and cardboard");
  assert.equal(savedCategory?.image, "https://i.ibb.co/category-image.png");
  assert.equal(savedCategory?.pricePerKg, 12.5);
  assert.equal(savedCategory?.isActive, true);
  assert.equal(created.name, "Mixed Paper");
});

test("category service stores multipart isActive values and defaults omitted values to true", async (t) => {
  await t.test('isActive "true" creates an active category', async () => {
    const service = createCategoryService(createDependencies());
    const category = await service({ ...categoryInput, isActive: "true" }, imageBuffer);
    assert.equal(category.isActive, true);
  });

  await t.test('isActive "false" creates an inactive category', async () => {
    const service = createCategoryService(createDependencies());
    const category = await service({ ...categoryInput, isActive: "false" }, imageBuffer);
    assert.equal(category.isActive, false);
  });

  await t.test("omitted isActive defaults to true", async () => {
    const service = createCategoryService(createDependencies());
    const category = await service(categoryInput, imageBuffer);
    assert.equal(category.isActive, true);
  });
});

test("category service rejects invalid isActive values before upload", async () => {
  let uploadCalls = 0;
  const service = createCategoryService(
    createDependencies({
      uploadImage: async () => {
        uploadCalls += 1;
        return "https://i.ibb.co/category-image.png";
      },
    }),
  );

  for (const isActive of ["True", " false", "", true, false, 1, null]) {
    await assert.rejects(
      service({ ...categoryInput, isActive }, imageBuffer),
      (error: unknown) => {
        assert.ok(error instanceof AppError);
        assert.equal(error.statusCode, 400);
        return true;
      },
    );
  }

  assert.equal(uploadCalls, 0);
});

test("category model defaults active and requires an image and positive price", async () => {
  const category = new CategoryModel({
    name: "Paper",
    description: "Paper waste",
    image: "https://i.ibb.co/category-image.png",
    pricePerKg: 1,
  });
  await category.validate();
  assert.equal(category.isActive, true);

  const missingImage = new CategoryModel({
    name: "Paper",
    description: "Paper waste",
    pricePerKg: 1,
  });
  await assert.rejects(missingImage.validate());

  const invalidPrice = new CategoryModel({
    name: "Paper",
    description: "Paper waste",
    image: "https://i.ibb.co/category-image.png",
    pricePerKg: 0,
  });
  await assert.rejects(invalidPrice.validate());
});

test("category listing returns active and inactive categories and supports an empty result", async () => {
  const active = new CategoryModel({
    name: "Paper",
    description: "Paper waste",
    image: "https://i.ibb.co/paper.png",
    pricePerKg: 1,
  });
  const inactive = new CategoryModel({
    name: "Glass",
    description: "Glass waste",
    image: "https://i.ibb.co/glass.png",
    pricePerKg: 2,
    isActive: false,
  });
  const service = createGetAllCategoriesService(async () => [active, inactive]);
  const categories = await service();

  assert.equal(categories.length, 2);
  assert.equal(categories[0].isActive, true);
  assert.equal(categories[1].isActive, false);

  const emptyService = createGetAllCategoriesService(async () => []);
  assert.deepEqual(await emptyService(), []);
});

test("active category listing uses only public fields and returns an empty result", async () => {
  const active = new CategoryModel({
    name: "Paper",
    description: "Paper waste",
    image: "https://i.ibb.co/paper.png",
    pricePerKg: 1,
  });
  const inactive = new CategoryModel({
    name: "Glass",
    description: "Glass waste",
    image: "https://i.ibb.co/glass.png",
    pricePerKg: 2,
    isActive: false,
  });
  let receivedFilter: { isActive: true } | undefined;
  let receivedFields = "";
  const service = createGetActiveCategoriesService(async (filter, fields) => {
    receivedFilter = filter;
    receivedFields = fields;
    return [active, inactive].filter((category) => category.isActive === filter.isActive);
  });

  const categories = await service();
  assert.deepEqual(receivedFilter, { isActive: true });
  assert.equal(receivedFields, "_id name description image pricePerKg");
  assert.equal(categories.length, 1);
  assert.equal(categories[0].isActive, true);

  const emptyService = createGetActiveCategoriesService(async () => []);
  assert.deepEqual(await emptyService(), []);
});

test("category service rejects missing fields and non-positive prices before upload", async () => {
  let uploadCalls = 0;
  const service = createCategoryService(
    createDependencies({
      uploadImage: async () => {
        uploadCalls += 1;
        return "https://i.ibb.co/category-image.png";
      },
    }),
  );
  const invalidInputs: unknown[] = [
    { description: "Paper", pricePerKg: "1" },
    { name: "Paper", pricePerKg: "1" },
    { name: "Paper", description: "Paper", pricePerKg: "" },
    { name: "Paper", description: "Paper", pricePerKg: "0" },
    { name: "Paper", description: "Paper", pricePerKg: "-1" },
    { name: "Paper", description: "Paper", pricePerKg: "Infinity" },
  ];

  for (const input of invalidInputs) {
    await assert.rejects(service(input, imageBuffer), (error: unknown) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.statusCode, 400);
      return true;
    });
  }

  assert.equal(uploadCalls, 0);
});

test("category service does not save when ImgBB upload fails", async () => {
  let saveCalls = 0;
  const service = createCategoryService(
    createDependencies({
      uploadImage: async () => {
        throw new AppError(502, "Image hosting service is unavailable");
      },
      saveCategory: async (category) => {
        saveCalls += 1;
        return new CategoryModel(category);
      },
    }),
  );

  await assert.rejects(service(categoryInput, imageBuffer), (error: unknown) => {
    assert.ok(error instanceof AppError);
    assert.equal(error.statusCode, 502);
    return true;
  });
  assert.equal(saveCalls, 0);
});

test("category service returns a safe error when MongoDB save fails", async () => {
  const service = createCategoryService(
    createDependencies({
      saveCategory: async () => {
        throw new Error("database details must not escape");
      },
    }),
  );

  await assert.rejects(service(categoryInput, imageBuffer), (error: unknown) => {
    assert.ok(error instanceof AppError);
    assert.equal(error.statusCode, 500);
    assert.equal(error.message, "Failed to save category");
    return true;
  });
});

const makeExistingCategory = () =>
  new CategoryModel({
    name: "Existing Paper",
    description: "Existing description",
    image: "https://i.ibb.co/original.png",
    pricePerKg: 8,
    isActive: true,
  });

const createUpdateDependencies = (
  overrides: Partial<{
    findCategoryById: (id: string) => Promise<CategoryDocument | null>;
    uploadImage: (buffer: Buffer) => Promise<string>;
    saveCategory: (category: CategoryDocument) => Promise<CategoryDocument>;
  }> = {},
) => ({
  findCategoryById: async () => makeExistingCategory(),
  uploadImage: async () => "https://i.ibb.co/replacement.png",
  saveCategory: async (category: CategoryDocument) => category,
  ...overrides,
});

const categoryId = "507f1f77bcf86cd799439011";

test("category PATCH applies a JSON partial update and preserves omitted fields", async () => {
  const existing = makeExistingCategory();
  const service = createUpdateCategoryService(
    createUpdateDependencies({ findCategoryById: async () => existing }),
  );

  const updated = await service(
    categoryId,
    { name: "  Recycled Paper  ", isActive: false },
    { isMultipart: false },
  );

  assert.equal(updated.name, "Recycled Paper");
  assert.equal(updated.description, "Existing description");
  assert.equal(updated.pricePerKg, 8);
  assert.equal(updated.image, "https://i.ibb.co/original.png");
  assert.equal(updated.isActive, false);
});

test("category PATCH parses multipart fields and the literal false value strictly", async () => {
  const existing = makeExistingCategory();
  const service = createUpdateCategoryService(
    createUpdateDependencies({ findCategoryById: async () => existing }),
  );

  const updated = await service(
    categoryId,
    { description: "  Updated description  ", pricePerKg: "12.5", isActive: "false" },
    { isMultipart: true },
  );

  assert.equal(updated.description, "Updated description");
  assert.equal(updated.pricePerKg, 12.5);
  assert.equal(updated.isActive, false);
  assert.equal(updated.name, "Existing Paper");
});

test("category PATCH replaces an image only when a file is supplied", async () => {
  const existing = makeExistingCategory();
  const replacementBuffer = Buffer.from("replacement image");
  let uploadedBuffer: Buffer | undefined;
  let saved = false;
  const operationOrder: string[] = [];
  const service = createUpdateCategoryService(
    createUpdateDependencies({
      findCategoryById: async () => {
        operationOrder.push("find");
        return existing;
      },
      uploadImage: async (buffer) => {
        operationOrder.push("upload");
        uploadedBuffer = buffer;
        return "https://i.ibb.co/replacement.png";
      },
      saveCategory: async (category) => {
        operationOrder.push("save");
        saved = true;
        return category;
      },
    }),
  );

  const updated = await service(
    categoryId,
    { isActive: "false" },
    { isMultipart: true, imageBuffer: replacementBuffer },
  );

  assert.equal(uploadedBuffer, replacementBuffer);
  assert.equal(saved, true);
  assert.deepEqual(operationOrder, ["find", "upload", "save"]);
  assert.equal(updated.image, "https://i.ibb.co/replacement.png");
  assert.equal(updated.isActive, false);
});

test("category PATCH rejects invalid IDs, missing categories, and empty updates", async (t) => {
  await t.test("invalid ID returns 400 before lookup", async () => {
    let lookupCalls = 0;
    const service = createUpdateCategoryService(
      createUpdateDependencies({
        findCategoryById: async () => {
          lookupCalls += 1;
          return makeExistingCategory();
        },
      }),
    );

    await assert.rejects(service("not-an-object-id", { name: "Paper" }, { isMultipart: false }), (error: unknown) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.statusCode, 400);
      return true;
    });
    assert.equal(lookupCalls, 0);
  });

  await t.test("missing category returns 404", async () => {
    let uploadCalls = 0;
    const service = createUpdateCategoryService(
      createUpdateDependencies({
        findCategoryById: async () => null,
        uploadImage: async () => {
          uploadCalls += 1;
          return "https://i.ibb.co/replacement.png";
        },
      }),
    );
    await assert.rejects(
      service(categoryId, { name: "Paper" }, { isMultipart: true, imageBuffer }),
      (error: unknown) => {
        assert.ok(error instanceof AppError);
        assert.equal(error.statusCode, 404);
        return true;
      },
    );
    assert.equal(uploadCalls, 0);
  });

  await t.test("empty update returns 400", async () => {
    const service = createUpdateCategoryService(createUpdateDependencies());
    await assert.rejects(service(categoryId, {}, { isMultipart: false }), (error: unknown) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.statusCode, 400);
      return true;
    });
  });
});

test("category PATCH validates only supplied fields and rejects unsupported fields", async (t) => {
  const invalidUpdates: Array<{ input: unknown; isMultipart: boolean }> = [
    { input: { name: "  " }, isMultipart: false },
    { input: { name: 2 }, isMultipart: false },
    { input: { description: "" }, isMultipart: false },
    { input: { description: null }, isMultipart: false },
    { input: { pricePerKg: "4" }, isMultipart: false },
    { input: { pricePerKg: "Infinity" }, isMultipart: true },
    { input: { pricePerKg: "0" }, isMultipart: true },
    { input: { pricePerKg: -1 }, isMultipart: false },
    { input: { isActive: "false" }, isMultipart: false },
    { input: { isActive: "False" }, isMultipart: true },
    { input: { _id: "507f1f77bcf86cd799439012" }, isMultipart: false },
    { input: { arbitrary: "value" }, isMultipart: false },
  ];

  for (const [index, item] of invalidUpdates.entries()) {
    await t.test(`invalid update ${index + 1} returns 400`, async () => {
      const service = createUpdateCategoryService(createUpdateDependencies());
      await assert.rejects(
        service(categoryId, item.input, { isMultipart: item.isMultipart }),
        (error: unknown) => {
          assert.ok(error instanceof AppError);
          assert.equal(error.statusCode, 400);
          return true;
        },
      );
    });
  }
});

test("category PATCH does not save on image upload or database save failure", async (t) => {
  await t.test("image upload failure leaves save untouched", async () => {
    let saveCalls = 0;
    const service = createUpdateCategoryService(
      createUpdateDependencies({
        uploadImage: async () => {
          throw new AppError(502, "Image hosting service is unavailable");
        },
        saveCategory: async (category) => {
          saveCalls += 1;
          return category;
        },
      }),
    );

    await assert.rejects(
      service(categoryId, { name: "Updated" }, { isMultipart: true, imageBuffer }),
      (error: unknown) => {
        assert.ok(error instanceof AppError);
        assert.equal(error.statusCode, 502);
        return true;
      },
    );
    assert.equal(saveCalls, 0);
  });

  await t.test("database save failure returns a safe 500", async () => {
    const service = createUpdateCategoryService(
      createUpdateDependencies({
        saveCategory: async () => {
          throw new Error("database details must not escape");
        },
      }),
    );

    await assert.rejects(
      service(categoryId, { name: "Updated" }, { isMultipart: false }),
      (error: unknown) => {
        assert.ok(error instanceof AppError);
        assert.equal(error.statusCode, 500);
        assert.equal(error.message, "Failed to update category");
        return true;
      },
    );
  });
});

const createDeleteDependencies = (
  overrides: Partial<{
    findCategoryById: (id: string) => Promise<CategoryDocument | null>;
    saveCategory: (category: CategoryDocument) => Promise<CategoryDocument>;
  }> = {},
) => ({
  findCategoryById: async () => makeExistingCategory(),
  saveCategory: async (category: CategoryDocument) => category,
  ...overrides,
});

test("category DELETE deactivates and saves without a physical deletion operation", async () => {
  const category = makeExistingCategory();
  const original = {
    name: category.name,
    description: category.description,
    image: category.image,
    pricePerKg: category.pricePerKg,
  };
  let saveCalls = 0;
  let savedDocument: CategoryDocument | undefined;
  const operations: string[] = [];
  const service = createDeleteCategoryService(
    createDeleteDependencies({
      findCategoryById: async () => {
        operations.push("findCategoryById");
        return category;
      },
      saveCategory: async (document) => {
        operations.push("saveCategory");
        saveCalls += 1;
        savedDocument = document;
        return document;
      },
    }),
  );

  const result = await service(categoryId);

  assert.equal(saveCalls, 1);
  assert.deepEqual(operations, ["findCategoryById", "saveCategory"]);
  assert.equal(savedDocument, category);
  assert.equal(result, category);
  assert.equal(result.isActive, false);
  assert.deepEqual(
    {
      name: result.name,
      description: result.description,
      image: result.image,
      pricePerKg: result.pricePerKg,
    },
    original,
  );
});

test("category DELETE validates IDs and returns 404 for a valid missing ID", async (t) => {
  await t.test("invalid ID returns 400 without lookup", async () => {
    let lookupCalls = 0;
    const service = createDeleteCategoryService(
      createDeleteDependencies({
        findCategoryById: async () => {
          lookupCalls += 1;
          return makeExistingCategory();
        },
      }),
    );

    await assert.rejects(service("not-an-object-id"), (error: unknown) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.statusCode, 400);
      return true;
    });
    assert.equal(lookupCalls, 0);
  });

  await t.test("valid but missing Category returns 404", async () => {
    const service = createDeleteCategoryService(
      createDeleteDependencies({ findCategoryById: async () => null }),
    );
    await assert.rejects(service(categoryId), (error: unknown) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.statusCode, 404);
      return true;
    });
  });
});

test("category DELETE returns a safe error when saving deactivation fails", async () => {
  const service = createDeleteCategoryService(
    createDeleteDependencies({
      saveCategory: async () => {
        throw new Error("database details must not escape");
      },
    }),
  );

  await assert.rejects(service(categoryId), (error: unknown) => {
    assert.ok(error instanceof AppError);
    assert.equal(error.statusCode, 500);
    assert.equal(error.message, "Failed to deactivate category");
    return true;
  });
});

test("deactivated category is excluded from public category results", async () => {
  const category = makeExistingCategory();
  const deleteService = createDeleteCategoryService(
    createDeleteDependencies({ findCategoryById: async () => category }),
  );
  await deleteService(categoryId);

  const publicListService = createGetActiveCategoriesService(async (filter) =>
    category.isActive === filter.isActive ? [category] : [],
  );
  assert.deepEqual(await publicListService(), []);
});
