/**
 * Seed script: loads care professionals, care recipients, and visits into MongoDB.
 * Run with: node src/seed.ts
 *
 * Coordinates are approximated from Singapore postal districts (no live geocoding).
 * SGT datetimes (UTC+8) are converted and stored as UTC.
 */

import mongoose from "mongoose";
import { CareProfessional } from "./models/CareProfessional.ts";
import { CareRecipient } from "./models/CareRecipient.ts";
import { Visit } from "./models/Visit.ts";

const MONGO_URL = process.env.MONGO_URL ?? "mongodb://localhost:27017/app";

// Approximate [lng, lat] by Singapore postal prefix (first 2 digits)
const POSTAL_COORDS: Record<string, [number, number]> = {
  "52": [103.9538, 1.3521], // Tampines
  "56": [103.8498, 1.3691], // Ang Mo Kio
  "46": [103.9273, 1.3236], // Bedok
  "40": [103.8991, 1.3202], // Eunos
  "41": [103.9094, 1.3160], // Kembangan
  "47": [103.9280, 1.3350], // Bedok Reservoir
};

function coordsForPostal(postal: string): [number, number] {
  const prefix = postal.slice(0, 2);
  return POSTAL_COORDS[prefix] ?? [103.8198, 1.3521]; // fallback: central SG
}

// Duration in minutes between two "HH:MM" strings
function durationMinutes(start: string, end: string): number {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  return (eh * 60 + em) - (sh * 60 + sm);
}

// Convert SGT datetime string "YYYY-MM-DD HH:MM" to UTC Date
function sgtToUtc(sgt: string): Date {
  return new Date(`${sgt.replace(" ", "T")}:00+08:00`);
}

async function seed() {
  await mongoose.connect(MONGO_URL);
  console.log("Connected to MongoDB");

  await CareProfessional.deleteMany({});
  await CareRecipient.deleteMany({});
  await Visit.deleteMany({});

  // ── Care Professionals ──────────────────────────────────────────────────────

  const cp1 = await CareProfessional.create({
    name: "Nurul Huda binte Ismail",
    gender: "Female",
    role: "Enrolled Nurse",
    address: { street: "512 Tampines Avenue 4", unit: "#07-88", postal: "520512" },
    location: { type: "Point", coordinates: coordsForPostal("520512") },
    services: ["Wound Dressing", "Personal Care & Hygiene", "Check in visit"],
    languages: ["Malay", "English"],
    email: "nurul.huda@example.com",
    phone: "+65 9234 58710",
    availableDays: ["Mon", "Wed", "Fri"],
  });

  const cp2 = await CareProfessional.create({
    name: "Xavier Tan",
    gender: "Male",
    role: "Registered Nurse",
    address: { street: "321 Ang Mo Kio Avenue 3", unit: "#05-210", postal: "560321" },
    location: { type: "Point", coordinates: coordsForPostal("560321") },
    services: ["Wound Dressing"],
    languages: ["English", "Mandarin", "Hokkien"],
    email: "xavier.tan@example.com",
    phone: "+65 9187 23061",
    availableDays: ["Mon", "Tue", "Thu", "Sat", "Sun"],
  });

  const cp3 = await CareProfessional.create({
    name: "Chua Siew Lan",
    gender: "Female",
    role: "Caregiver",
    address: { street: "115 Bedok North Road", unit: "#04-301", postal: "460115" },
    location: { type: "Point", coordinates: coordsForPostal("460115") },
    services: ["Housekeeping", "Check in visit", "Personal Care & Hygiene"],
    languages: ["Teochew", "Mandarin"],
    email: "siewlan.chua@example.com",
    phone: "+65 8412 77592",
    availableDays: ["Sat", "Sun"],
  });

  const cp4 = await CareProfessional.create({
    name: "Suresh s/o Ganesan",
    gender: "Male",
    role: "Caregiver",
    address: { street: "6 Eunos Crescent", unit: "#09-2541", postal: "400006" },
    location: { type: "Point", coordinates: coordsForPostal("400006") },
    services: ["Medical Escort"],
    languages: ["Tamil", "English"],
    email: "suresh.g@example.com",
    phone: "+65 9675 30283",
    availableDays: ["Tue", "Thu", "Fri"],
  });

  console.log("Seeded 4 care professionals");

  // ── Care Recipients ─────────────────────────────────────────────────────────

  const cr1 = await CareRecipient.create({
    name: "Tan Ah Kow",
    gender: "Male",
    dob: new Date("1941-03-14"),
    address: { street: "456 Ang Mo Kio Avenue 10", unit: "#08-1234", postal: "560456" },
    location: { type: "Point", coordinates: coordsForPostal("560456") },
    languages: ["Hokkien", "Mandarin"],
    services: ["Wound Dressing"],
    schedule: {
      frequency: "Daily",
      timeslot: { start: "08:00", end: "09:00" },
      days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    },
    startDate: new Date("2027-12-01"),
    nextOfKin: { name: "Tan Mei Ling", relation: "Daughter", email: "meiling.tan@example.com" },
    partner: "Pineapple Care",
  });

  const cr2 = await CareRecipient.create({
    name: "Siti Aminah binte Abdullah",
    gender: "Female",
    dob: new Date("1948-08-02"),
    address: { street: "201 Tampines Street 21", unit: "#03-112", postal: "520201" },
    location: { type: "Point", coordinates: coordsForPostal("520201") },
    languages: ["Malay"],
    services: ["Personal Care & Hygiene"],
    schedule: {
      frequency: "Once a week",
      timeslot: { start: "10:00", end: "12:00" },
      days: ["Wed"],
    },
    startDate: new Date("2027-11-24"),
    nextOfKin: { name: "Muhammad Faizal bin Rahman", relation: "Son", email: "faizal.rahman@example.com" },
    partner: "Pineapple Care",
  });

  const cr3 = await CareRecipient.create({
    name: "Rajendran s/o Krishnan",
    gender: "Male",
    dob: new Date("1952-11-30"),
    address: { street: "22 Jalan Kembangan", postal: "419140" },
    location: { type: "Point", coordinates: coordsForPostal("419140") },
    languages: ["Tamil", "English"],
    services: ["Medical Escort"],
    schedule: {
      frequency: "Multiple a week",
      timeslot: { start: "08:30", end: "12:30" },
      days: ["Wed", "Thu"],
    },
    startDate: new Date("2027-12-02"),
    nextOfKin: { name: "Kamala d/o Subramaniam", relation: "Wife", email: "kamala.s@example.com" },
    partner: "Orange Care",
  });

  const cr4 = await CareRecipient.create({
    name: "Lim Bee Hoon",
    gender: "Female",
    dob: new Date("1938-06-19"),
    address: { street: "8 Bedok Reservoir Road", unit: "#12-05", postal: "479244" },
    location: { type: "Point", coordinates: coordsForPostal("479244") },
    languages: ["Teochew", "Mandarin"],
    services: ["Housekeeping", "Check in visit"],
    schedule: {
      frequency: "Once a week",
      timeslot: { start: "14:00", end: "17:00" },
      days: ["Sat"],
    },
    startDate: new Date("2027-11-27"),
    nextOfKin: { name: "Lim Xin Yi", relation: "Granddaughter", email: "xinyi.lim@example.com" },
    partner: "Pineapple Care",
  });

  const cr5 = await CareRecipient.create({
    name: "Osman bin Jamal",
    gender: "Male",
    dob: new Date("1946-05-11"),
    address: { street: "812 Tampines Street 81", unit: "#06-430", postal: "520812" },
    location: { type: "Point", coordinates: coordsForPostal("520812") },
    languages: ["Malay", "English"],
    services: ["Wound Dressing", "Personal Care & Hygiene"],
    schedule: {
      frequency: "3 times a week",
      timeslot: { start: "08:30", end: "10:30" },
      days: ["Mon", "Wed", "Fri"],
    },
    startDate: new Date("2027-11-30"),
    nextOfKin: { name: "Nor Azlina binte Osman", relation: "Daughter", email: "azlina.osman@example.com" },
    partner: "Orange Care",
  });

  console.log("Seeded 5 care recipients");

  // ── Visits ──────────────────────────────────────────────────────────────────
  // Visits 001 and 002 are pre-assigned (Xavier Tan and Nurul Huda respectively)

  await Visit.insertMany([
    {
      visitId: "001",
      careRecipientId: cr1._id,
      careProfessionalId: cp2._id,
      datetime: sgtToUtc("2027-12-01 08:00"),
      durationMinutes: durationMinutes("08:00", "09:00"),
      status: "assigned",
    },
    {
      visitId: "002",
      careRecipientId: cr1._id,
      careProfessionalId: cp1._id,
      datetime: sgtToUtc("2027-12-02 08:00"),
      durationMinutes: durationMinutes("08:00", "09:00"),
      status: "assigned",
    },
    {
      visitId: "003",
      careRecipientId: cr2._id,
      datetime: sgtToUtc("2027-11-24 10:00"),
      durationMinutes: durationMinutes("10:00", "12:00"),
      status: "unassigned",
    },
    {
      visitId: "004",
      careRecipientId: cr2._id,
      datetime: sgtToUtc("2027-12-01 10:00"),
      durationMinutes: durationMinutes("10:00", "12:00"),
      status: "unassigned",
    },
    {
      visitId: "005",
      careRecipientId: cr3._id,
      datetime: sgtToUtc("2027-12-01 08:30"),
      durationMinutes: durationMinutes("08:30", "12:30"),
      status: "unassigned",
    },
    {
      visitId: "006",
      careRecipientId: cr3._id,
      datetime: sgtToUtc("2027-12-02 08:30"),
      durationMinutes: durationMinutes("08:30", "12:30"),
      status: "unassigned",
    },
    {
      visitId: "007",
      careRecipientId: cr4._id,
      datetime: sgtToUtc("2027-11-27 14:00"),
      durationMinutes: durationMinutes("14:00", "17:00"),
      status: "unassigned",
    },
    {
      visitId: "008",
      careRecipientId: cr4._id,
      datetime: sgtToUtc("2027-12-04 14:00"),
      durationMinutes: durationMinutes("14:00", "17:00"),
      status: "unassigned",
    },
    {
      visitId: "009",
      careRecipientId: cr5._id,
      datetime: sgtToUtc("2027-11-30 08:30"),
      durationMinutes: durationMinutes("08:30", "10:30"),
      status: "unassigned",
    },
    {
      visitId: "010",
      careRecipientId: cr5._id,
      datetime: sgtToUtc("2027-12-02 08:30"),
      durationMinutes: durationMinutes("08:30", "10:30"),
      status: "unassigned",
    },
    {
      visitId: "011",
      careRecipientId: cr3._id,
      datetime: sgtToUtc("2027-12-03 08:30"),
      durationMinutes: durationMinutes("09:30", "10:40"),
      status: "unassigned",
    },
    {
      visitId: "012",
      careRecipientId: cr2._id,
      datetime: sgtToUtc("2027-12-01 08:00"),
      durationMinutes: durationMinutes("08:00", "09:00"),
      status: "unassigned",
    },
  ]);

  console.log("Seeded 12 visits");
  await mongoose.disconnect();
  console.log("Done.");
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
