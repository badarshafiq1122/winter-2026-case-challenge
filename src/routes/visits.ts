import { Router } from "express";
import { Visit } from "../models/Visit.ts";
import { CareRecipient } from "../models/CareRecipient.ts";
import { CareProfessional } from "../models/CareProfessional.ts";

const router = Router();

// GET /visits — list all visits with CR name, services, and assigned CP name
router.get("/", async (_req, res) => {
  const visits = await Visit.find().sort({ visitId: 1 }).lean();

  const enriched = await Promise.all(
    visits.map(async (v) => {
      const [cr, cp] = await Promise.all([
        CareRecipient.findById(v.careRecipientId).lean(),
        v.careProfessionalId ? CareProfessional.findById(v.careProfessionalId).lean() : null,
      ]);
      return {
        visitId: v.visitId,
        careRecipientId: v.careRecipientId,
        careRecipientName: cr?.name ?? null,
        services: cr?.services ?? [],
        datetime: v.datetime,
        durationMinutes: v.durationMinutes,
        status: v.status,
        assignedCpName: cp?.name ?? null,
      };
    })
  );

  res.json(enriched);
});

export default router;
