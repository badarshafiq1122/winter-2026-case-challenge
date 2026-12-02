import mongoose, { Schema, Document } from "mongoose";

export interface ICareRecipient extends Document {
  name: string;
  gender: string;
  dob: Date;
  address: {
    street: string;
    unit?: string;
    postal: string;
  };
  location: {
    type: "Point";
    coordinates: [number, number]; // [lng, lat]
  };
  languages: string[];
  services: string[];
  schedule: {
    frequency: string;
    timeslot: { start: string; end: string }; // "HH:MM"
    days: string[]; // ["Mon", "Wed", "Fri"]
  };
  startDate: Date;
  nextOfKin: {
    name: string;
    relation: string;
    email: string;
  };
  partner: string;
}

const CareRecipientSchema = new Schema<ICareRecipient>({
  name: { type: String, required: true },
  gender: String,
  dob: Date,
  address: {
    street: String,
    unit: String,
    postal: String,
  },
  location: {
    type: { type: String, enum: ["Point"], default: "Point" },
    coordinates: { type: [Number], required: true },
  },
  languages: [String],
  services: [String],
  schedule: {
    frequency: String,
    timeslot: { start: String, end: String },
    days: [String],
  },
  startDate: Date,
  nextOfKin: {
    name: String,
    relation: String,
    email: String,
  },
  partner: String,
});

CareRecipientSchema.index({ location: "2dsphere" });

export const CareRecipient = mongoose.model<ICareRecipient>(
  "CareRecipient",
  CareRecipientSchema
);
