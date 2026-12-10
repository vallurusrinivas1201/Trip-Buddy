import React, { useMemo } from 'react';

/**
 * Safely un-wraps any raw JSON string (e.g. {"response":"..."} or ```json { ... } ```)
 * or object into clean, human-readable text.
 */
export function extractCleanMessage(raw: unknown): string {
  if (raw === null || raw === undefined) return '';

  if (typeof raw !== 'string') {
    if (typeof raw === 'object') {
      const obj = raw as Record<string, any>;
      const candidate = obj.response || obj.answer || obj.message || obj.content || obj.reply || obj.text;
      if (typeof candidate === 'string') return candidate.trim();
      return JSON.stringify(raw);
    }
    return String(raw);
  }

  let text = raw.trim();

  // Strip code fences if the entire text is wrapped in ```json ... ```
  if (text.startsWith('```')) {
    const fenceMatch = text.match(/^```(?:json|markdown)?\s*([\s\S]*?)\s*```$/);
    if (fenceMatch && fenceMatch[1]) {
      const inner = fenceMatch[1].trim();
      if ((inner.startsWith('{') && inner.endsWith('}')) || (inner.startsWith('[') && inner.endsWith(']'))) {
        text = inner;
      } else {
        return inner;
      }
    }
  }

  // Parse JSON object if wrapped in curly braces
  if (text.startsWith('{') && text.endsWith('}')) {
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === 'object') {
        const candidate = parsed.response || parsed.answer || parsed.message || parsed.content || parsed.reply || parsed.text;
        if (typeof candidate === 'string') {
          return candidate.trim();
        }
      }
    } catch {
      // Not valid JSON, return as-is
    }
  }

  return text;
}

/**
 * Parses inline Markdown elements (**bold**, *italic*, `code`, [link](url)).
 * Constrained to single lines to avoid regex backtracking on malformed markers.
 */
function renderInlineFormatting(text: string): React.ReactNode {
  if (!text) return null;

  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*\n]+?\*\*|\*[^*\n]+?\*|`[^`\n]+?`|\[[^\]\n]+?\]\([^)\s\n]+?\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.substring(lastIndex, match.index));
    }

    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**') && token.length >= 4) {
      parts.push(<strong key={match.index} className="font-bold text-charcoal">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('*') && token.endsWith('*') && token.length >= 2) {
      parts.push(<em key={match.index} className="italic text-charcoal-700">{token.slice(1, -1)}</em>);
    } else if (token.startsWith('`') && token.endsWith('`') && token.length >= 2) {
      parts.push(
        <code key={match.index} className="px-1.5 py-0.5 rounded bg-charcoal/10 text-charcoal-900 font-mono text-[11px]">
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[') && token.includes('](') && token.endsWith(')')) {
      const linkMatch = token.match(/^\[(.*?)\]\((.*?)\)$/);
      if (linkMatch) {
        parts.push(
          <a
            key={match.index}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sage-700 hover:text-sage-800 underline font-medium"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        parts.push(token);
      }
    } else {
      parts.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex));
  }

  return parts.length === 1 ? parts[0] : parts;
}

const HEADING_REGEX = /^(#{1,6})\s+(.*)$/;
const UNORDERED_LIST_REGEX = /^[-*]\s+/;
const ORDERED_LIST_REGEX = /^\d+\.\s+/;
const TABLE_ROW_REGEX = /^\|.*\|$/;

function isBlockStarter(trimmed: string): boolean {
  return (
    !trimmed ||
    trimmed.startsWith('```') ||
    TABLE_ROW_REGEX.test(trimmed) ||
    HEADING_REGEX.test(trimmed) ||
    trimmed.startsWith('>') ||
    UNORDERED_LIST_REGEX.test(trimmed) ||
    ORDERED_LIST_REGEX.test(trimmed)
  );
}

function parseMarkdownBlocks(cleanContent: string): React.ReactNode[] {
  const lines = cleanContent.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const loopStartIndex = i;
    const trimmed = lines[i].trim();

    // 1. Skip empty lines
    if (!trimmed) {
      i++;
      continue;
    }

    // 2. Fenced code block (``` ... ```)
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length && lines[i].trim().startsWith('```')) {
        i++;
      }
      blocks.push(
        <pre key={`code-${loopStartIndex}`} className="my-2 p-3 rounded-xl bg-charcoal/5 border border-beige-200 overflow-x-auto text-[11px] font-mono text-charcoal">
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    // 3. Markdown Table detection (| ... |)
    if (TABLE_ROW_REGEX.test(trimmed)) {
      const tableLines: string[] = [];
      while (i < lines.length && TABLE_ROW_REGEX.test(lines[i].trim())) {
        tableLines.push(lines[i].trim());
        i++;
      }

      if (tableLines.length >= 2) {
        const parseRow = (line: string) =>
          line
            .replace(/^\|/, '')
            .replace(/\|$/, '')
            .split('|')
            .map((c) => c.trim());

        const headerCells = parseRow(tableLines[0]);
        const isSeparator = /^\|?(\s*:?-+:?\s*\|?)+$/.test(tableLines[1]);
        const bodyLines = isSeparator ? tableLines.slice(2) : tableLines.slice(1);
        const bodyRows = bodyLines.map(parseRow);

        blocks.push(
          <div key={`table-${loopStartIndex}`} className="overflow-x-auto my-3 rounded-xl border border-beige-300 shadow-xs">
            <table className="min-w-full text-xs text-left divide-y divide-beige-200">
              <thead className="bg-sage/15 text-sage-900 font-bold">
                <tr>
                  {headerCells.map((h, hIdx) => (
                    <th key={hIdx} className="px-3.5 py-2.5 font-bold tracking-tight text-sage-900 whitespace-nowrap">
                      {renderInlineFormatting(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-beige-200/60 bg-white">
                {bodyRows.map((row, rIdx) => (
                  <tr key={rIdx} className={rIdx % 2 === 0 ? 'bg-white' : 'bg-beige-50/50 hover:bg-beige-50 transition-colors'}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-3.5 py-2 text-charcoal">
                        {renderInlineFormatting(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }

      // Single pipe line fallback so it still renders instead of getting dropped
      blocks.push(
        <p key={`pipe-p-${loopStartIndex}`} className="my-1.5 leading-relaxed text-xs text-charcoal">
          {renderInlineFormatting(tableLines[0])}
        </p>
      );
      continue;
    }

    // 4. Headings (# through ######)
    const headingMatch = trimmed.match(HEADING_REGEX);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      if (level === 1) {
        blocks.push(
          <h2 key={`h1-${loopStartIndex}`} className="font-black text-lg text-charcoal mt-4 mb-2">
            {renderInlineFormatting(text)}
          </h2>
        );
      } else if (level === 2) {
        blocks.push(
          <h3 key={`h2-${loopStartIndex}`} className="font-bold text-base text-charcoal mt-3.5 mb-1.5">
            {renderInlineFormatting(text)}
          </h3>
        );
      } else if (level === 3) {
        blocks.push(
          <h4 key={`h3-${loopStartIndex}`} className="font-bold text-sm text-charcoal mt-3 mb-1.5 flex items-center gap-1.5">
            {renderInlineFormatting(text)}
          </h4>
        );
      } else {
        blocks.push(
          <h5 key={`h4-${loopStartIndex}`} className="font-bold text-xs uppercase tracking-wide text-sage-900 mt-2.5 mb-1">
            {renderInlineFormatting(text)}
          </h5>
        );
      }
      i++;
      continue;
    }

    // 5. Blockquotes (> ...)
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s*/, ''));
        i++;
      }
      blocks.push(
        <blockquote key={`quote-${loopStartIndex}`} className="border-l-3 border-sage-500 bg-sage-50/60 rounded-r-xl px-3 py-2 my-2 text-xs italic text-charcoal-700 leading-relaxed">
          {quoteLines.map((ql, qIdx) => (
            <p key={qIdx}>{renderInlineFormatting(ql)}</p>
          ))}
        </blockquote>
      );
      continue;
    }

    // 6. Unordered List Items (- ... or * ...)
    if (UNORDERED_LIST_REGEX.test(trimmed)) {
      const listItems: string[] = [];
      while (i < lines.length && UNORDERED_LIST_REGEX.test(lines[i].trim())) {
        listItems.push(lines[i].trim().replace(UNORDERED_LIST_REGEX, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul-${loopStartIndex}`} className="space-y-1.5 my-2 pl-1">
          {listItems.map((item, lIdx) => (
            <li key={lIdx} className="flex items-start gap-2 text-xs leading-relaxed text-charcoal">
              <span className="text-sage-600 font-bold mt-0.5">•</span>
              <div className="flex-1">{renderInlineFormatting(item)}</div>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // 7. Ordered List Items (1. ... 2. ...)
    if (ORDERED_LIST_REGEX.test(trimmed)) {
      const listItems: { num: string; text: string }[] = [];
      while (i < lines.length && ORDERED_LIST_REGEX.test(lines[i].trim())) {
        const itemLine = lines[i].trim();
        const match = itemLine.match(/^(\d+)\.\s+(.*)$/);
        if (match) {
          listItems.push({ num: match[1], text: match[2] });
        }
        i++;
      }
      blocks.push(
        <ol key={`ol-${loopStartIndex}`} className="space-y-1.5 my-2 pl-1">
          {listItems.map((item, lIdx) => (
            <li key={lIdx} className="flex items-start gap-2 text-xs leading-relaxed text-charcoal">
              <span className="font-bold text-sage-700 min-w-[1.2rem]">{item.num}.</span>
              <div className="flex-1">{renderInlineFormatting(item.text)}</div>
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // 8. Regular paragraph
    const paraLines: string[] = [];
    while (i < lines.length && !isBlockStarter(lines[i].trim())) {
      paraLines.push(lines[i].trim());
      i++;
    }

    if (paraLines.length > 0) {
      blocks.push(
        <p key={`p-${loopStartIndex}`} className="my-1.5 leading-relaxed text-xs text-charcoal">
          {renderInlineFormatting(paraLines.join(' '))}
        </p>
      );
    }

    // Invariant guard: always guarantee forward progress on unrecognized lines
    if (i === loopStartIndex) {
      blocks.push(
        <p key={`fallback-${loopStartIndex}`} className="my-1.5 leading-relaxed text-xs text-charcoal">
          {renderInlineFormatting(trimmed)}
        </p>
      );
      i++;
    }
  }

  return blocks;
}

interface FormattedMessageProps {
  content: string;
  className?: string;
}

export const FormattedMessage: React.FC<FormattedMessageProps> = React.memo(({ content, className = '' }) => {
  const cleanContent = useMemo(() => extractCleanMessage(content), [content]);
  const blocks = useMemo(() => parseMarkdownBlocks(cleanContent), [cleanContent]);

  return <div className={`space-y-1 ${className}`}>{blocks}</div>;
});

FormattedMessage.displayName = 'FormattedMessage';
