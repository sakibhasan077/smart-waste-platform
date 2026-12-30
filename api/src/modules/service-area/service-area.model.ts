import mongoose, { Schema } from "mongoose";
import type { ServiceArea } from "./service-area.interface.js";
import { normalizeServiceAreaText } from "./service-area.utils.js";

const serviceAreaSchema = new Schema<ServiceArea>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    cityOrDistrict: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    isActive: {
      type: Boolean,
      required: true,
      default: true,
    },
    normalizedName: {
      type: String,
      required: true,
      select: false,
    },
    normalizedCityOrDistrict: {
      type: String,
      required: true,
      select: false,
    },
  },
  {
    collection: "serviceAreas",
    timestamps: true,
  },
);

serviceAreaSchema.pre("validate", function () {
  if (typeof this.name === "string") {
    this.normalizedName = normalizeServiceAreaText(this.name);
  }
  if (typeof this.cityOrDistrict === "string") {
    this.normalizedCityOrDistrict = normalizeServiceAreaText(
      this.cityOrDistrict,
    );
  }
});

serviceAreaSchema.index(
  { normalizedName: 1, normalizedCityOrDistrict: 1 },
  { unique: true, name: "unique_service_area_name_city" },
);

serviceAreaSchema.index(
  { isActive: 1, createdAt: -1 },
  { name: "service_area_activity_created" },
);

const ServiceAreaModel =
  mongoose.models.ServiceArea ??
  mongoose.model<ServiceArea>("ServiceArea", serviceAreaSchema);

export default ServiceAreaModel;
