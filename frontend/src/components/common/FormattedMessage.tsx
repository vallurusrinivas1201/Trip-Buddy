import React from 'react';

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
 */
function renderInlineFormatting(text: string): React.ReactNode {
  if (!text) return null;

  // Split by bold (**...**), italic (*...*), code (`...`), or links ([...](...))
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*.*?\*\*|\*.*?\*|`.*?`|\[.*?\]\(.*?\))/g;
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

interface FormattedMessageProps {
  content: string;
  className?: string;
}

export const FormattedMessage: React.FC<FormattedMessageProps> = ({ content, className = '' }) => {
  const cleanContent = extractCleanMessage(content);

  // Split content into blocks (paragraphs, tables, lists, headings)
  const lines = cleanContent.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    // 1. Skip completely empty lines
    if (!trimmed) {
      i++;
      continue;
    }

    // 2. Markdown Table detection (| ... |)
    if (trimmed.startsWith('|') && trimmed.endsWith('|') && trimmed.includes('|')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        tableLines.push(lines[i].trim());
        i++;
      }

      if (tableLines.length >= 2) {
        const parseRow = (line: string) => {
          return line
            .replace(/^\|/, '')
            .replace(/\|$/, '')
            .split('|')
            .map((c) => c.trim());
        };

        const headerCells = parseRow(tableLines[0]);
        // Row 1 is usually separator (|---|---|)
        const isSeparator = /^\|?(\s*:?-+:?\s*\|?)+$/.test(tableLines[1]);
        const bodyLines = isSeparator ? tableLines.slice(2) : tableLines.slice(1);
        const bodyRows = bodyLines.map(parseRow);

        blocks.push(
          <div key={`table-${i}`} className="overflow-x-auto my-3 rounded-xl border border-beige-300 shadow-xs">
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
    }

    // 3. Headings (#, ##, ###, ####)
    if (trimmed.startsWith('### ')) {
      blocks.push(
        <h4 key={`h3-${i}`} className="font-bold text-sm text-charcoal mt-3 mb-1.5 flex items-center gap-1.5">
          {renderInlineFormatting(trimmed.substring(4))}
        </h4>
      );
      i++;
      continue;
    }
    if (trimmed.startsWith('## ')) {
      blocks.push(
        <h3 key={`h2-${i}`} className="font-bold text-base text-charcoal mt-3.5 mb-1.5">
          {renderInlineFormatting(trimmed.substring(3))}
        </h3>
      );
      i++;
      continue;
    }
    if (trimmed.startsWith('# ')) {
      blocks.push(
        <h2 key={`h1-${i}`} className="font-black text-lg text-charcoal mt-4 mb-2">
          {renderInlineFormatting(trimmed.substring(2))}
        </h2>
      );
      i++;
      continue;
    }

    // 4. Blockquotes (> ...)
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s*/, ''));
        i++;
      }
      blocks.push(
        <blockquote key={`quote-${i}`} className="border-l-3 border-sage-500 bg-sage-50/60 rounded-r-xl px-3 py-2 my-2 text-xs italic text-charcoal-700 leading-relaxed">
          {quoteLines.map((ql, qIdx) => (
            <p key={qIdx}>{renderInlineFormatting(ql)}</p>
          ))}
        </blockquote>
      );
      continue;
    }

    // 5. Unordered List Items (- ... or * ...)
    if (/^[-*]\s+/.test(trimmed)) {
      const listItems: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        listItems.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="space-y-1.5 my-2 pl-1">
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

    // 6. Ordered List Items (1. ... 2. ...)
    if (/^\d+\.\s+/.test(trimmed)) {
      const listItems: { num: string; text: string }[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const itemLine = lines[i].trim();
        const match = itemLine.match(/^(\d+)\.\s+(.*)$/);
        if (match) {
          listItems.push({ num: match[1], text: match[2] });
        }
        i++;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="space-y-1.5 my-2 pl-1">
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

    // 7. Regular paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('|') &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('>') &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }

    if (paraLines.length > 0) {
      blocks.push(
        <p key={`p-${i}`} className="my-1.5 leading-relaxed text-xs text-charcoal">
          {renderInlineFormatting(paraLines.join(' '))}
        </p>
      );
    }
  }

  return <div className={`space-y-1 ${className}`}>{blocks}</div>;
};
