import type { Instrumentation } from "next";

export const onRequestError: Instrumentation.onRequestError = (
  _error,
  request,
  context,
) => {
  const id = request.headers["x-request-id"];
  console.error(
    JSON.stringify({
      event: "request_failed",
      requestId:
        typeof id === "string" && /^[a-f0-9-]{36}$/.test(id) ? id : null,
      routeType: context.routeType,
      method: request.method,
      at: new Date().toISOString(),
    }),
  );
};
