import mongoose, { Schema, Document, Types } from "mongoose";

export type VisitStatus = "unassigned" | "assigned";

export interface IVisit extends Document {
  visitId: string; // human-readable id from docs e.g. "001"
  careRecipientId: Types.ObjectId;
  careProfessionalId?: Types.ObjectId;
  datetime: Date; // stored as UTC (docs are SGT/UTC+8)
  durationMinutes: number;
  status: VisitStatus;
}

const VisitSchema = new Schema<IVisit>({
  visitId: { type: String, required: true, unique: true },
  careRecipientId: { type: Schema.Types.ObjectId, ref: "CareRecipient", required: true },
  careProfessionalId: { type: Schema.Types.ObjectId, ref: "CareProfessional", default: null },
  datetime: { type: Date, required: true },
  durationMinutes: { type: Number, required: true },
  status: { type: String, enum: ["unassigned", "assigned"], default: "unassigned" },
});

export const Visit = mongoose.model<IVisit>("Visit", VisitSchema);
