import React from 'react';

/**
 * Safe React renderer for lightweight tutoring markdown (fenced code blocks,
 * inline `code`, **bold**, *italic*, and paragraphs). Never uses dangerouslySetInnerHTML.
 */
export function FormattedText({ text }: { text: string }) {
  const segments = text.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2.5 text-[14.5px] leading-relaxed text-[#25201C]">
      {segments.map((segment, idx) => {
        if (segment.startsWith('```') && segment.endsWith('```')) {
          const withoutFence = segment.slice(3, -3);
          const firstNewline = withoutFence.indexOf('\n');
          const lang = firstNewline >= 0 ? withoutFence.slice(0, firstNewline).trim() : '';
          const code = firstNewline >= 0 ? withoutFence.slice(firstNewline + 1) : withoutFence;
          return (
            <div key={idx} className="overflow-hidden rounded-lg border border-[#DDD1BE] bg-[#F3ECE0]">
              {lang && (
                <div className="border-b border-[#DDD1BE] px-3 py-1 font-mono text-[11px] text-[#766B5F]">
                  {lang}
                </div>
              )}
              <pre className="overflow-x-auto p-3 font-mono text-[12.5px] leading-relaxed text-[#25201C]">
                <code>{code.trimEnd()}</code>
              </pre>
            </div>
          );
        }

        const lines = segment.split('\n').filter((line) => line.trim().length > 0);
        return (
          <div key={idx} className="space-y-1.5">
            {lines.map((line, lineIdx) => {
              const isQuote = line.startsWith('> ');
              const cleanLine = isQuote ? line.slice(2) : line;
              return (
                <p
                  key={lineIdx}
                  className={
                    isQuote
                      ? 'rounded-md bg-[#ECE3D3] px-3 py-2 text-[13.5px] text-[#3E362F]'
                      : ''
                  }
                >
                  {renderInline(cleanLine)}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

export function renderInline(line: string): React.ReactNode[] {
  const parts = line.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={i}
          className="rounded bg-[#EEF1F5] px-1.5 py-0.5 font-mono text-[12.5px] text-[#1F4060]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-[#25201C]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={i} className="italic text-[#3E362F]">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}
