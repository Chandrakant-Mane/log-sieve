import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent } from 'react';
import { Check, Copy, Download, FileCode2, FileUp, Trash2 } from 'lucide-react';
import { CATEGORY_ORDER, type ScrubResult } from '../../core/index.js';
import { SAMPLE_LOG_PRESETS, type SampleLogPreset } from '../data/samples.js';
import { FRIENDLY_CATEGORY_META } from '../utils/labels.js';

interface ActionBarProps {
  hasInput: boolean;
  activePresetId: SampleLogPreset['id'] | null;
  result: ScrubResult;
  onSelectPreset: (preset: SampleLogPreset) => void;
  onUploadContent: (text: string) => void;
  onClear: () => void;
}

function buildMarkdownReport(result: ScrubResult): string {
  const parts: string[] = [];
  for (const cat of CATEGORY_ORDER) {
    const count = result.report.byCategory[cat];
    if (count > 0) {
      parts.push(`${count} ${FRIENDLY_CATEGORY_META[cat].label.toLowerCase()}`);
    }
  }
  const summary =
    parts.length > 0
      ? `Cleaned locally with log-sieve (${parts.join(', ')})`
      : 'Cleaned locally with log-sieve (no secrets found)';

  return ['```log', result.scrubbedText, '```', '', `> ${summary}`].join('\n');
}

export function ActionBar({
  hasInput,
  activePresetId,
  result,
  onSelectPreset,
  onUploadContent,
  onClear,
}: ActionBarProps) {
  const [copiedMode, setCopiedMode] = useState<'clean' | 'markdown' | null>(null);
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(
    null,
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const segContainerRef = useRef<HTMLDivElement | null>(null);
  const segButtonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const updateIndicator = () => {
    if (!activePresetId || !segContainerRef.current) {
      setIndicator(null);
      return;
    }
    const activeBtn = segButtonRefs.current.get(activePresetId);
    if (!activeBtn) {
      setIndicator(null);
      return;
    }
    setIndicator({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
    });
  };

  useLayoutEffect(() => {
    updateIndicator();
  }, [activePresetId]);

  useEffect(() => {
    window.addEventListener('resize', updateIndicator);
    return () => window.removeEventListener('resize', updateIndicator);
  });

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const content = await file.text();
      onUploadContent(content);
    }
    event.target.value = '';
  };

  const triggerCopy = async (mode: 'clean' | 'markdown') => {
    const text = mode === 'clean' ? result.scrubbedText : buildMarkdownReport(result);
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopiedMode(mode);
    window.setTimeout(() => {
      setCopiedMode((cur) => (cur === mode ? null : cur));
    }, 1800);
  };

  const handleDownload = () => {
    if (!result.scrubbedText) return;
    const blob = new Blob([result.scrubbedText], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    link.href = url;
    link.download = `cleaned-${stamp}.log`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const hasOutput = result.scrubbedText.length > 0;

  return (
    <div className="studio-toolbar">
      <div className="studio-toolbar-left">
        <div
          ref={segContainerRef}
          className="sliding-segments"
          role="group"
          aria-label="Sample files"
        >
          {indicator && (
            <span
              className="segment-glider"
              aria-hidden="true"
              style={{
                width: `${indicator.width}px`,
                transform: `translateX(${indicator.left - 3}px)`,
              }}
            />
          )}

          {SAMPLE_LOG_PRESETS.map((preset) => (
            <button
              key={preset.id}
              ref={(el) => {
                if (el) segButtonRefs.current.set(preset.id, el);
                else segButtonRefs.current.delete(preset.id);
              }}
              type="button"
              className={`seg-item ${activePresetId === preset.id ? 'is-active' : ''}`}
              title={preset.description}
              onClick={() => onSelectPreset(preset)}
            >
              {preset.buttonLabel}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="btn-glass"
          onClick={() => fileInputRef.current?.click()}
          title="Open a local .log, .txt, .env, .json, or .har file"
        >
          <FileUp size={13} />
          <span>Open file</span>
        </button>

        <button
          type="button"
          className="btn-glass"
          disabled={!hasInput}
          onClick={onClear}
        >
          <Trash2 size={13} />
          <span>Clear</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".log,.txt,.json,.env,.har,.yaml,.yml,.conf,*/*"
          className="sr-only"
          onChange={handleFileChange}
        />
      </div>

      <div className="studio-toolbar-right">
        <button
          type="button"
          className="btn-glass"
          disabled={!hasOutput}
          onClick={handleDownload}
          title="Download cleaned log"
        >
          <Download size={13} />
          <span>Download</span>
        </button>

        <button
          type="button"
          className="btn-glass"
          disabled={!hasOutput}
          onClick={() => triggerCopy('markdown')}
          title="Copy formatted Markdown for GitHub Issues or Discord"
        >
          {copiedMode === 'markdown' ? <Check size={13} /> : <FileCode2 size={13} />}
          <span>{copiedMode === 'markdown' ? 'Copied Markdown' : 'Copy Markdown'}</span>
        </button>

        <button
          type="button"
          className="btn-luminous"
          disabled={!hasOutput}
          onClick={() => triggerCopy('clean')}
        >
          {copiedMode === 'clean' ? <Check size={13} /> : <Copy size={13} />}
          <span>{copiedMode === 'clean' ? 'Copied' : 'Copy clean'}</span>
        </button>
      </div>
    </div>
  );
}
