"use client";

import { buildConsoleBridgeScript } from "./file-ops";

export interface SandboxRunOutput {
  level: "log" | "info" | "warn" | "error";
  text: string;
}

export interface SandboxRunResult {
  outputs: SandboxRunOutput[];
  timedOut: boolean;
}

/**
 * Executes learner JavaScript strictly inside an isolated, disposable iframe
 * (`sandbox="allow-scripts"`, NO `allow-same-origin`) with a CSP forbidding
 * network requests, cookies, storage, and parent DOM/secret access.
 */
export function runJavaScriptInSandbox(
  code: string,
  options?: { timeoutMs?: number },
): Promise<SandboxRunResult> {
  const timeoutMs = options?.timeoutMs ?? 2500;
  const token = `run_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const outputs: SandboxRunOutput[] = [];

  return new Promise((resolve) => {
    const iframe = document.createElement("iframe");
    iframe.setAttribute("sandbox", "allow-scripts");
    iframe.style.display = "none";
    iframe.setAttribute("aria-hidden", "true");

    let settled = false;
    let timer: number | null = null;

    const cleanup = () => {
      if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
      }
      window.removeEventListener("message", handleMessage);
      iframe.remove();
    };

    const finish = (timedOut: boolean) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({ outputs, timedOut });
    };

    const handleMessage = (event: MessageEvent) => {
      const data = event.data as {
        source?: string;
        token?: string;
        level?: string;
        text?: string;
      } | null;

      if (!data || data.source !== "omnivibe-sandbox" || data.token !== token) {
        return;
      }

      if (data.level === "__done__") {
        finish(false);
        return;
      }

      const level =
        data.level === "error" || data.level === "warn" || data.level === "info"
          ? data.level
          : "log";
      outputs.push({ level, text: String(data.text ?? "") });
    };

    window.addEventListener("message", handleMessage);

    timer = window.setTimeout(() => {
      outputs.push({
        level: "error",
        text: `Execution stopped after ${timeoutMs}ms (possible infinite loop).`,
      });
      finish(true);
    }, timeoutMs);

    const safeCode = code.replace(/<\/script>/gi, "<\\/script>");
    const bridge = buildConsoleBridgeScript(token);

    iframe.srcdoc = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline';" />
${bridge}
</head>
<body>
<script>
(function () {
  var TOKEN = ${JSON.stringify(token)};
  try {
    ${safeCode}
  } catch (err) {
    console.error(err instanceof Error ? (err.name + ": " + err.message) : String(err));
  } finally {
    try {
      parent.postMessage({ source: "omnivibe-sandbox", token: TOKEN, level: "__done__", text: "" }, "*");
    } catch (e) {}
  }
})();
</script>
</body>
</html>`;

    document.body.appendChild(iframe);
  });
}
