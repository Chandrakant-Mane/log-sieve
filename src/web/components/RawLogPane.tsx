import { useState, type DragEvent } from 'react';
import { FileUp } from 'lucide-react';

interface RawLogPaneProps {
  value: string;
  onChange: (nextValue: string) => void;
}

export function RawLogPane({ value, onChange }: RawLogPaneProps) {
  const [isDragging, setIsDragging] = useState(false);

  const lineCount = value.length === 0 ? 0 : value.split('\n').length;
  const sizeLabel =
    value.length >= 1024
      ? `${(value.length / 1024).toFixed(1)} KB`
      : `${value.length} B`;

  const handleDrop = async (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) {
      const text = await file.text();
      onChange(text);
    }
  };

  return (
    <section
      className={`studio-pane ${isDragging ? 'drag-active' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      aria-label="Original input"
    >
      <div className="pane-bar">
        <span className="pane-eyebrow">ORIGINAL</span>
        <span className="pane-telemetry">
          {lineCount} LINES · {sizeLabel}
        </span>
      </div>

      <div className="editor-wrap">
        <textarea
          className="studio-textarea"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
          placeholder="Paste logs, stack traces, .env files, JSON, or HAR captures here — or drop a file."
          aria-label="Original log input"
        />
        {isDragging && (
          <div className="drop-scrim" aria-hidden="true">
            <FileUp size={22} />
            <span>Drop file to clean locally</span>
          </div>
        )}
      </div>
    </section>
  );
}
