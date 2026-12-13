import "server-only";

export function assistantEnabled() {
  return (
    process.env.AI_ASSISTANT_ENABLED === "1" &&
    Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN)
  );
}
