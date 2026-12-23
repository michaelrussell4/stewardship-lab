import { useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, Upload, X, Check } from 'lucide-react';
import type { ScenarioState } from '../finance/types';
import { validateImportedScenario } from '../finance/storage';

interface ScenarioDialogProps {
  open: boolean;
  onClose: () => void;
  scenario: ScenarioState;
  onImport: (state: ScenarioState) => void;
  onReset: () => void;
}

export function ScenarioDialog({ open, onClose, scenario, onImport, onReset }: ScenarioDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pasteText, setPasteText] = useState('');
  const [status, setStatus] = useState<{ kind: 'idle' | 'ok' | 'err'; message: string }>({
    kind: 'idle',
    message: '',
  });

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      setStatus({ kind: 'idle', message: '' });
      dlg.showModal();
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialogRef.current) {
      onClose();
    }
  };

  const handleExport = () => {
    const payload = JSON.stringify({ ...scenario, savedAt: new Date().toISOString() }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stewardship-lab-scenario-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatus({ kind: 'ok', message: 'Scenario JSON downloaded.' });
  };

  const handleCopyJson = async () => {
    try {
      const payload = JSON.stringify({ ...scenario, savedAt: new Date().toISOString() }, null, 2);
      await navigator.clipboard.writeText(payload);
      setStatus({ kind: 'ok', message: 'Scenario JSON copied to clipboard.' });
    } catch {
      setStatus({ kind: 'err', message: 'Clipboard access unavailable in this browser context.' });
    }
  };

  const applyImport = (raw: string) => {
    const check = validateImportedScenario(raw);
    if (!check.ok) {
      setStatus({ kind: 'err', message: check.error });
      return;
    }
    onImport(check.state);
    setPasteText('');
    setStatus({ kind: 'ok', message: 'Scenario imported and saved locally.' });
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      applyImport(text);
    } catch {
      setStatus({ kind: 'err', message: 'Unable to read selected file.' });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={handleBackdropClick}
      aria-labelledby="scenario-dialog-title"
      className="rounded-[2px]"
    >
      <div className="border-t-2 border-[var(--navy)]">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] px-5 py-4">
          <div>
            <h2 id="scenario-dialog-title" className="font-editorial text-lg font-semibold text-[var(--ink)]">
              Scenario Persistence &amp; Archive
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              All assumptions auto-save to browser storage. Export a JSON snapshot for backup or sharing.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="journal-btn p-1.5"
            aria-label="Close scenario dialog"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-5 px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={handleExport} className="journal-btn journal-btn-primary">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download JSON
            </button>
            <button type="button" onClick={handleCopyJson} className="journal-btn">
              Copy JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="journal-btn"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Import File
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFile}
              className="sr-only"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="scenario-paste-json"
              className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]"
            >
              Paste Scenario JSON
            </label>
            <textarea
              id="scenario-paste-json"
              rows={5}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder='{"version": 1, "roth": { ... }}'
              className="journal-input font-mono text-xs"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={!pasteText.trim()}
                onClick={() => applyImport(pasteText)}
                className="journal-btn disabled:opacity-45"
              >
                Load Pasted JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  onReset();
                  setStatus({ kind: 'ok', message: 'Restored baseline institutional assumptions.' });
                }}
                className="journal-btn text-[var(--burgundy)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset Defaults
              </button>
            </div>
          </div>

          {status.kind !== 'idle' && (
            <div
              role="status"
              className={`flex items-center gap-2 border px-3 py-2 text-xs rounded-[2px] ${
                status.kind === 'ok'
                  ? 'border-[var(--forest)] bg-[var(--surface-subtle)] text-[var(--forest)]'
                  : 'border-[var(--burgundy)] bg-[var(--surface-subtle)] text-[var(--burgundy)]'
              }`}
            >
              {status.kind === 'ok' && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
              <span>{status.message}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border)] bg-[var(--surface-subtle)] px-5 py-3 text-[11px] text-[var(--ink-muted)] tabular-nums">
          <span>Last saved: {new Date(scenario.savedAt).toLocaleString()}</span>
          <button type="button" onClick={onClose} className="journal-btn">
            Done
          </button>
        </div>
      </div>
    </dialog>
  );
}
