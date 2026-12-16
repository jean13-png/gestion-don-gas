import { createHmac } from "crypto";

// Notifie l'assistant Telegram d'une nouvelle proposition de don.
// Règles : non bloquant (un échec n'empêche jamais l'enregistrement du don),
// signé HMAC + horodatage, et ne transmet ni nom ni coordonnées du donateur.
export function notifierAssistantDon(donnees: { reference: string; nature: string }): void {
  try {
    const url = process.env.ASSISTANT_DON_WEBHOOK_URL;
    const secret = process.env.DON_WEBHOOK_SECRET;
    if (!url || !secret) return;
    const corps = JSON.stringify({
      reference: donnees.reference.slice(0, 64),
      nature: donnees.nature.slice(0, 60),
    });
    const horodatage = String(Math.floor(Date.now() / 1000));
    const signature = createHmac("sha256", secret).update(`${horodatage}.${corps}`).digest("hex");
    void fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Assistant-Timestamp": horodatage,
        "X-Assistant-Signature": signature,
      },
      body: corps,
      signal: AbortSignal.timeout(5000),
      redirect: "error",
    }).catch(() => {
      console.error("[assistant] notification de don non envoyée");
    });
  } catch {
    console.error("[assistant] notification de don non envoyée");
  }
}
