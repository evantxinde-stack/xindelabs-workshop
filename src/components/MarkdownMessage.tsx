"use client";

import React from "react";

/**
 * Lightweight, zero-dependency, XSS-safe Markdown renderer for AI Mentor replies.
 * Supports: fenced code blocks, headings, bullet/numbered lists, **bold**, *italic*, and `inline code`.
 */

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  // Match `code`, **bold**, or *italic* (non-greedy, single line)
  const tokenRegex = /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return (
        <code
          key={key}
          className="rounded border border-[#163020] bg-black/50 px-1.5 py-0.5 font-mono text-[12px] text-[#00FF88]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      return (
        <strong key={key} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length >= 2) {
      return (
        <em key={key} className="italic text-white/95">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

type Block =
  | { type: "code"; lang: string; content: string }
  | { type: "heading"; level: number; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "p"; lines: string[] };

function parseBlocks(markdown: string): Block[] {
  const normalized = markdown.replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  const blocks: Block[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    const fenceMatch = line.match(/^```(\w*)\s*$/);
    if (fenceMatch) {
      const lang = fenceMatch[1] || "";
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // consume closing ```
      blocks.push({ type: "code", lang, content: codeLines.join("\n") });
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Heading (# .. ###)
    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({
        type: "heading",
        level: headingMatch[1].length,
        text: headingMatch[2].trim(),
      });
      i++;
      continue;
    }

    // Unordered list (- item or * item)
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, "").trim());
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    // Ordered list (1. item)
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, "").trim());
        i++;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    // Paragraph (group consecutive plain lines)
    const pLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].startsWith("```") &&
      !/^#{1,3}\s+/.test(lines[i]) &&
      !/^\s*[-*•]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      pLines.push(lines[i]);
      i++;
    }
    blocks.push({ type: "p", lines: pLines });
  }

  return blocks;
}

export function MarkdownMessage({ content }: { content: string }) {
  const blocks = parseBlocks(content);

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-white/90">
      {blocks.map((block, idx) => {
        if (block.type === "code") {
          return (
            <div
              key={idx}
              className="overflow-hidden rounded-xl border border-[#163020] bg-[#050A07]"
            >
              {block.lang ? (
                <div className="border-b border-[#163020] px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-[#00FF88]/70">
                  {block.lang}
                </div>
              ) : null}
              <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed text-[#A7F3D0]">
                <code>{block.content}</code>
              </pre>
            </div>
          );
        }

        if (block.type === "heading") {
          return (
            <p
              key={idx}
              className={`font-semibold text-white ${
                block.level === 1 ? "text-base" : "text-sm"
              }`}
            >
              {renderInline(block.text, `h-${idx}`)}
            </p>
          );
        }

        if (block.type === "ul") {
          return (
            <ul key={idx} className="space-y-1.5 pl-4">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="list-disc marker:text-[#00FF88]">
                  {renderInline(item, `ul-${idx}-${itemIdx}`)}
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === "ol") {
          return (
            <ol key={idx} className="space-y-1.5 pl-5">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="list-decimal marker:font-mono marker:text-xs marker:text-[#00FF88]">
                  {renderInline(item, `ol-${idx}-${itemIdx}`)}
                </li>
              ))}
            </ol>
          );
        }

        return (
          <p key={idx} className="whitespace-pre-wrap">
            {block.lines.map((l, lineIdx) => (
              <React.Fragment key={lineIdx}>
                {lineIdx > 0 ? <br /> : null}
                {renderInline(l, `p-${idx}-${lineIdx}`)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
