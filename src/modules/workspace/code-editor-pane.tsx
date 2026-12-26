"use client";

import Prism from "prismjs";
import "prismjs/components/prism-css";
import "prismjs/components/prism-javascript";
import "prismjs/components/prism-json";
import "prismjs/components/prism-jsx";
import "prismjs/components/prism-markdown";
import "prismjs/components/prism-markup";
import "prismjs/components/prism-tsx";
import "prismjs/components/prism-typescript";

import { useMemo, useRef, type KeyboardEvent, type UIEvent } from "react";
import "@/components/code-view/code-theme.css";

import { getFileLanguage } from "./file-ops";

interface CodeEditorPaneProps {
  filePath: string;
  value: string;
  onChange: (nextValue: string) => void;
  onSave?: () => void;
  onRun?: () => void;
  readOnly?: boolean;
}

export function CodeEditorPane({
  filePath,
  value,
  onChange,
  onSave,
  onRun,
  readOnly = false,
}: CodeEditorPaneProps) {
  const preRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const language = getFileLanguage(filePath);

  const highlightedHtml = useMemo(() => {
    const grammar = Prism.languages[language] ?? Prism.languages.markup;
    // Trailing newline keeps pre height aligned with textarea when last line is empty.
    return Prism.highlight(value + "\n", grammar, language);
  }, [value, language]);

  const lineCount = useMemo(() => Math.max(1, value.split("\n").length), [value]);

  const handleScroll = (event: UIEvent<HTMLTextAreaElement>) => {
    const target = event.currentTarget;
    if (preRef.current) {
      preRef.current.scrollTop = target.scrollTop;
      preRef.current.scrollLeft = target.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = target.scrollTop;
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      onSave?.();
      return;
    }
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      onRun?.();
      return;
    }
    if (event.key === "Tab" && !readOnly) {
      event.preventDefault();
      const target = event.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = value.slice(0, start) + "  " + value.slice(end);
      onChange(next);
      window.requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = start + 2;
          textareaRef.current.selectionEnd = start + 2;
        }
      });
    }
  };

  return (
    <div className="relative flex h-full w-full overflow-hidden bg-background font-mono text-[13px] leading-[1.6]">
      <div
        ref={gutterRef}
        aria-hidden="true"
        className="w-11 shrink-0 select-none overflow-hidden border-r bg-sidebar/60 py-3 pr-2.5 text-right text-xs leading-[1.6] text-muted-foreground"
      >
        {Array.from({ length: lineCount }, (_, i) => (
          <div key={i} className="h-[20.8px]">
            {i + 1}
          </div>
        ))}
      </div>

      <div className="relative flex-1 min-w-0 h-full overflow-hidden">
        <pre
          ref={preRef}
          aria-hidden="true"
          className="pointer-events-none m-0 h-full w-full overflow-hidden whitespace-pre p-3 font-mono text-[13px] leading-[1.6]"
          style={{ tabSize: 2 }}
        >
          <code
            className={`language-${language} block font-mono text-[13px] leading-[1.6]`}
            dangerouslySetInnerHTML={{ __html: highlightedHtml }}
          />
        </pre>

        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onScroll={handleScroll}
          onKeyDown={handleKeyDown}
          readOnly={readOnly}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          aria-label={`Code editor for ${filePath}`}
          className="absolute inset-0 h-full w-full resize-none overflow-auto whitespace-pre border-0 bg-transparent p-3 font-mono text-[13px] leading-[1.6] text-transparent caret-foreground outline-none focus-visible:ring-0 selection:bg-primary/25"
          style={{ tabSize: 2 }}
        />
      </div>
    </div>
  );
}
