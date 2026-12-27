import type { FileMap } from "../types";

function escapeClosingScript(js: string): string {
  return js.replace(/<\/script/gi, "<\\/script");
}

export function buildPreviewDocument(files: FileMap): string {
  const html = files["index.html"] ?? "<!DOCTYPE html><html><body><p>No index.html yet.</p></body></html>";
  const css = files["styles.css"] ?? "";
  const js = escapeClosingScript(files["script.js"] ?? "");

  const consoleBridge = `<script>
    (function () {
      function send(level, args) {
        try {
          parent.postMessage({ source: "omnivibe-learn-preview", level: level, text: Array.from(args).map(String).join(" ") }, "*");
        } catch (error) {}
      }
      ["log", "warn", "error"].forEach(function (level) {
        var original = console[level];
        console[level] = function () {
          send(level, arguments);
          return original.apply(console, arguments);
        };
      });
      window.addEventListener("error", function (event) {
        send("error", [event.message]);
      });
    })();
  </script>`;

  let documentHtml = html;
  if (css) {
    if (/<\/head>/i.test(documentHtml)) {
      documentHtml = documentHtml.replace(/<\/head>/i, `<style>${css}</style></head>`);
    } else {
      documentHtml = `<style>${css}</style>${documentHtml}`;
    }
  }

  documentHtml = documentHtml.replace(/<\/body>/i, `${consoleBridge}<script>${js}</script></body>`);
  if (!/<\/body>/i.test(html)) {
    documentHtml += `${consoleBridge}<script>${js}</script>`;
  }
  return documentHtml;
}
