import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import visitsRouter from "./routes/visits.ts";
import matchRouter from "./routes/match.ts";
import assignRouter from "./routes/assign.ts";

const PORT = Number(process.env.PORT ?? 3000);
const MONGO_URL = process.env.MONGO_URL ?? "mongodb://localhost:27017/app";

await mongoose.connect(MONGO_URL);
console.log("Connected to MongoDB");

const __dirname = dirname(fileURLToPath(import.meta.url));

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(join(__dirname, "../public")));

app.get("/", (_req, res) => {
  res.json({ status: "ok", message: "Homage matching API" });
});

app.use("/visits", visitsRouter);
app.use("/visits", matchRouter);
app.use("/visits", assignRouter);

app.listen(PORT, () => {
  console.log(`Listening on http://localhost:${PORT}`);
});
