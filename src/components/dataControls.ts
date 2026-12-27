export const pendingKey = "routineos:tab:v1";
export function resetTab() {
  try {
    sessionStorage.removeItem(pendingKey);
  } catch {}
}
let instance: string | undefined;
export const tabId = () => (instance ??= crypto.randomUUID());
export function announceChange() {
  resetTab();
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel("routineos-session");
    channel.postMessage(tabId());
    channel.close();
  }
}
export async function request(body: object) {
  const response = await fetch("/api/integrations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Please try later.");
  return result;
}
