import { Router } from "express";
import type { Request, Response } from "express";
import { Visit } from "../models/Visit.ts";
import { CareRecipient } from "../models/CareRecipient.ts";
import { CareProfessional } from "../models/CareProfessional.ts";
import type { ICareProfessional } from "../models/CareProfessional.ts";

const router = Router();

// Map full day name → 3-letter abbreviation used in the model
const DAY_ABBR: Record<string, string> = {
  Sunday: "Sun",
  Monday: "Mon",
  Tuesday: "Tue",
  Wednesday: "Wed",
  Thursday: "Thu",
  Friday: "Fri",
  Saturday: "Sat",
};

function getDayAbbr(date: Date): string {
  const full = date.toLocaleDateString("en-SG", { timeZone: "Asia/Singapore", weekday: "long" });
  return DAY_ABBR[full] ?? full.slice(0, 3);
}

// Haversine distance in km between two [lng, lat] pairs
function haversineKm(
  [lng1, lat1]: [number, number],
  [lng2, lat2]: [number, number]
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * POST /visits/:visitId/match
 *
 * Returns a ranked list of eligible care professionals for the given visit.
 *
 * Eligibility:
 *   1. CP offers all services required by the CR
 *   2. CP is available on the visit's day of week
 *   3. CP has no other assigned visit whose window overlaps this visit's window
 *
 * Ranking (higher score = better):
 *   - History: number of previous assigned visits to this CR (+10 per visit)
 *   - Proximity: inverse distance to CR's address (+5 for <2 km, +3 for <5 km, +1 for <10 km)
 */
router.post("/:visitId/match", async (req: Request, res: Response) => {
  const { visitId } = req.params;

  const visit = await Visit.findOne({ visitId });
  if (!visit) {
    res.status(404).json({ error: `Visit ${visitId} not found` });
    return;
  }

  const cr = await CareRecipient.findById(visit.careRecipientId);
  if (!cr) {
    res.status(404).json({ error: "Care recipient not found for this visit" });
    return;
  }

  const visitDay = getDayAbbr(visit.datetime);
  const visitStart = visit.datetime;
  const visitEnd = new Date(visitStart.getTime() + visit.durationMinutes * 60_000);

  // 1. Filter: service match + day availability
  const candidates = await CareProfessional.find({
    services: { $all: cr.services },
    availableDays: visitDay,
  });

  // 2. Filter: no conflicting assigned visit
  // A conflict exists when another assigned visit overlaps [visitStart, visitEnd)
  const eligible: ICareProfessional[] = [];

  for (const cp of candidates) {
    const conflicting = await Visit.findOne({
      careProfessionalId: cp._id,
      status: "assigned",
      _id: { $ne: visit._id },
      $and: [
        { datetime: { $lt: visitEnd } },
        {
          $expr: {
            $gt: [
              { $add: [{ $toLong: "$datetime" }, { $multiply: ["$durationMinutes", 60_000] }] },
              visitStart.getTime(),
            ],
          },
        },
      ],
    });

    if (!conflicting) {
      eligible.push(cp);
    }
  }

  // 3. Score each eligible CP
  const crCoords = cr.location.coordinates as [number, number];

  const scored = await Promise.all(
    eligible.map(async (cp) => {
      // History: how many times has this CP visited this CR before?
      const historyCount = await Visit.countDocuments({
        careRecipientId: cr._id,
        careProfessionalId: cp._id,
        status: "assigned",
      });

      const historyScore = historyCount * 10;

      // Proximity score
      const cpCoords = cp.location.coordinates as [number, number];
      const distKm = haversineKm(cpCoords, crCoords);
      const proximityScore = distKm < 2 ? 5 : distKm < 5 ? 3 : distKm < 10 ? 1 : 0;

      return {
        cp: {
          id: cp._id,
          name: cp.name,
          role: cp.role,
          email: cp.email,
          services: cp.services,
          availableDays: cp.availableDays,
          distanceKm: Math.round(distKm * 10) / 10,
          previousVisitsToThisCR: historyCount,
        },
        score: historyScore + proximityScore,
      };
    })
  );

  scored.sort((a, b) => b.score - a.score);

  res.json({
    visitId,
    visitDatetime: visit.datetime,
    careRecipient: { id: cr._id, name: cr.name, services: cr.services },
    matches: scored.map(({ cp, score }) => ({ ...cp, score })),
  });
});

export default router;
