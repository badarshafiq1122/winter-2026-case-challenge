import { Router } from "express";
import type { Request, Response } from "express";
import { Visit } from "../models/Visit.ts";
import { CareProfessional } from "../models/CareProfessional.ts";
import { notify, NetworkError, InvalidInboxError } from "../notify.ts";

const router = Router();

const MAX_NOTIFY_ATTEMPTS = 3;
const NOTIFY_RETRY_DELAY_MS = 500;

async function notifyWithRetry(email: string, message: string): Promise<void> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_NOTIFY_ATTEMPTS; attempt++) {
    try {
      await notify(email, message);
      return;
    } catch (err) {
      if (err instanceof InvalidInboxError) {
        // Permanent failure — no point retrying
        throw err;
      }
      // NetworkError or unexpected — retry
      lastError = err;
      if (attempt < MAX_NOTIFY_ATTEMPTS) {
        await new Promise((r) => setTimeout(r, NOTIFY_RETRY_DELAY_MS * attempt));
      }
    }
  }

  throw lastError;
}

/**
 * POST /visits/:visitId/assign
 *
 * Body: { cpId: string }
 *
 * Assigns the given CP to the visit, then notifies the CP via notify.ts.
 * Retries on NetworkError (transient) up to 3 times.
 * Does not retry on InvalidInboxError (permanent) — assignment still succeeds
 * but a notification warning is included in the response.
 */
router.post("/:visitId/assign", async (req: Request, res: Response) => {
  const { visitId } = req.params;
  const { cpId } = req.body as { cpId?: string };

  if (!cpId) {
    res.status(400).json({ error: "cpId is required in the request body" });
    return;
  }

  const visit = await Visit.findOne({ visitId });
  if (!visit) {
    res.status(404).json({ error: `Visit ${visitId} not found` });
    return;
  }

  if (visit.status === "assigned") {
    res.status(409).json({ error: `Visit ${visitId} is already assigned` });
    return;
  }

  const cp = await CareProfessional.findById(cpId);
  if (!cp) {
    res.status(404).json({ error: `Care professional ${cpId} not found` });
    return;
  }

  // Persist the assignment
  visit.careProfessionalId = cp._id;
  visit.status = "assigned";
  await visit.save();

  // Notify the CP
  const message =
    `You have been assigned a visit (${visitId}) on ` +
    `${visit.datetime.toISOString()}. Please log in to the platform for details.`;

  let notificationStatus: "sent" | "failed";
  let notificationWarning: string | undefined;

  try {
    await notifyWithRetry(cp.email, message);
    notificationStatus = "sent";
  } catch (err) {
    notificationStatus = "failed";
    if (err instanceof InvalidInboxError) {
      notificationWarning = `CP email ${cp.email} is invalid — notification could not be delivered.`;
    } else {
      notificationWarning = "Notification failed after retries — the CP was not notified.";
    }
    console.error("Notification error:", err);
  }

  res.json({
    success: true,
    visitId,
    assignedTo: {
      id: cp._id,
      name: cp.name,
      email: cp.email,
    },
    notification: {
      status: notificationStatus,
      ...(notificationWarning && { warning: notificationWarning }),
    },
  });
});

export default router;
