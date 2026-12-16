import { createHash, timingSafeEqual } from "crypto";

// Clé dédiée à la lecture par l'assistant (en-tête X-Assistant-Key), comparée en temps constant.
export function cleLectureValide(recue: string | null): boolean {
  const attendue = process.env.DONS_LECTURE_KEY ?? "";
  if (!recue || attendue.length < 32) return false;
  const a = createHash("sha256").update(recue).digest();
  const b = createHash("sha256").update(attendue).digest();
  return timingSafeEqual(a, b);
}
