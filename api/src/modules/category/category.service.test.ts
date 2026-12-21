import assert from "node:assert/strict";
import test from "node:test";
import AppError from "../../errors/AppError.js";
import CategoryModel from "./category.model.js";
import {
  createGetActiveCategoriesService,
  createGetAllCategoriesService,
  createCategoryService,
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

test("category service uploads the image and saves a normalized active category", async () => {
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
