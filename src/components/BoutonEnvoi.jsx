"use client";

// Bouton d'envoi : se desactive des le premier clic, tant que le formulaire est en cours d'envoi.
import { useFormStatus } from "react-dom";

export function BoutonEnvoi({ className = "", disabled, style, ...props }) {
  const { pending } = useFormStatus();
  return (
    <button
      {...props}
      className={className}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      style={pending ? { ...style, cursor: "wait", opacity: 0.75 } : style}
    />
  );
}

export default BoutonEnvoi;
