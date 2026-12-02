import mongoose, { Schema, Document } from "mongoose";

export interface ICareProfessional extends Document {
  name: string;
  gender: string;
  role: string;
  address: {
    street: string;
    unit?: string;
    postal: string;
  };
  location: {
    type: "Point";
    coordinates: [number, number]; // [lng, lat]
  };
  services: string[];
  languages: string[];
  email: string;
  phone: string;
  availableDays: string[]; // ["Mon", "Wed", "Fri"]
}

const CareProfessionalSchema = new Schema<ICareProfessional>({
  name: { type: String, required: true },
  gender: String,
  role: String,
  address: {
    street: String,
    unit: String,
    postal: String,
  },
  location: {
    type: { type: String, enum: ["Point"], default: "Point" },
    coordinates: { type: [Number], required: true },
  },
  services: [String],
  languages: [String],
  email: { type: String, required: true },
  phone: String,
  availableDays: [String],
});

CareProfessionalSchema.index({ location: "2dsphere" });

export const CareProfessional = mongoose.model<ICareProfessional>(
  "CareProfessional",
  CareProfessionalSchema
);
