import mongoose, { Schema } from "mongoose";
import type { Category } from "./category.interface.js";

const categorySchema = new Schema<Category>({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  description: {
    type: String,
    required: true,
    trim: true,
  },
  image: {
    type: String,
    required: true,
  },
  pricePerKg: {
    type: Number,
    required: true,
    validate: {
      validator: (value: number) => Number.isFinite(value) && value > 0,
      message: "pricePerKg must be a positive number",
    },
  },
  isActive: {
    type: Boolean,
    required: true,
    default: true,
  },
});

const CategoryModel =
  mongoose.models.Category ??
  mongoose.model<Category>("Category", categorySchema);

export default CategoryModel;