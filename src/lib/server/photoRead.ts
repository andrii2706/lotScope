import Anthropic from "@anthropic-ai/sdk";
import { ANALYSIS_MODEL, AnalysisError } from "./analysis.ts";
import { MAX_PHOTOS } from "../shared/defaults.ts";
import { readingFromModel, vinFromModel } from "../shared/odometer.ts";
import type { MileageUnit, PhotoReading } from "@/types/report";

export const READ_MODEL = process.env.ANTHROPIC_READ_MODEL || "claude-haiku-4-5";
const MEDIA_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
const MAX_IMAGE_CHARS = 4_000_000;

const READ_PROMPT = `You look at photos of one car from a salvage auction listing and copy two things exactly as printed, nothing else.
1. The odometer: only if an instrument cluster or odometer display is visible and the total mileage digits are legible. Copy the number with its unit as shown (for example "48213 mi" or "77 590 km"). Ignore trip meters, range, speed, clock and temperature. If you cannot read every digit with confidence, return an empty string.
2. The VIN: only from a VIN plate, door-jamb sticker or windshield VIN tag where all 17 characters are legible. Copy it character by character. If any character is uncertain, return an empty string.
For each value give the 1-based number of the photo you read it from, or 0 when the value is empty. Never guess.`;

const READ_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["odometer", "odometerPhoto", "vin", "vinPhoto"],
  properties: {
    odometer: { type: "string", description: "Total odometer reading with unit as shown, or empty" },
    odometerPhoto: { type: "integer", description: "1-based photo number of the odometer, 0 if empty" },
    vin: { type: "string", description: "All 17 VIN characters, or empty" },
    vinPhoto: { type: "integer", description: "1-based photo number of the VIN, 0 if empty" },
  },
} as const;

export interface ReadInput {
  images: { mediaType: (typeof MEDIA_TYPES)[number]; data: string }[];
  unit: MileageUnit;
}

export function parseReadInput(body: unknown): ReadInput {
  const raw = (body && typeof body === "object" ? body : {}) as { images?: unknown; unit?: unknown };
  const list = Array.isArray(raw.images) ? raw.images : [];
  if (list.length === 0) throw new AnalysisError(400, "Додайте хоча б одне фото лота.");
  if (list.length > MAX_PHOTOS) throw new AnalysisError(400, `Не більше ${MAX_PHOTOS} фото за один аналіз.`);
  const images = list.map((img) => {
    const item = img as { mediaType?: unknown; data?: unknown };
    const mediaType = MEDIA_TYPES.find((m) => m === item?.mediaType);
    if (!mediaType || typeof item.data !== "string" || item.data.length === 0 || item.data.length > MAX_IMAGE_CHARS) {
      throw new AnalysisError(400, "Одне з фото має непідтримуваний формат або завеликий розмір.");
    }
    return { mediaType, data: item.data };
  });
  return { images, unit: raw.unit === "km" ? "km" : "mi" };
}

async function ask(model: string, input: ReadInput): Promise<Anthropic.Message> {
  const content: Anthropic.ContentBlockParam[] = [];
  input.images.forEach((img, i) => {
    content.push({ type: "text", text: `Photo ${i + 1}:` });
    content.push({ type: "image", source: { type: "base64", media_type: img.mediaType, data: img.data } });
  });
  content.push({ type: "text", text: "Return the odometer and VIN if they are legible." });
  return new Anthropic().messages.create({
    model,
    max_tokens: 400,
    system: READ_PROMPT,
    messages: [{ role: "user", content }],
    output_config: { format: { type: "json_schema", schema: READ_SCHEMA } },
  });
}

export async function readPhotos(input: ReadInput): Promise<PhotoReading | null> {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  let message: Anthropic.Message;
  try {
    message = await ask(READ_MODEL, input);
  } catch (error) {
    if (error instanceof Anthropic.APIError && error.status === 404 && READ_MODEL !== ANALYSIS_MODEL) {
      console.error("[read] model not found, falling back:", READ_MODEL);
      message = await ask(ANALYSIS_MODEL, input);
    } else {
      throw error;
    }
  }
  if (message.stop_reason === "refusal") return { odometer: null, vin: null };
  const text = message.content
    .filter((block): block is Anthropic.TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("");
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch {
    console.error("[read] response is not JSON:", text.slice(0, 200));
    return { odometer: null, vin: null };
  }
  const count = input.images.length;
  return { odometer: readingFromModel(parsed, count, input.unit), vin: vinFromModel(parsed, count) };
}
