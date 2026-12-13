"use client";

/** Also used in the public guide, with fixed values and no submission handler. */
export function AddAppFields({
  name, url, busy = false, errors = {}, reason, finding, autoFocus, submitLabel = "Add app", onName, onUrl, onSubmit,
}: {
  name: string;
  url: string;
  busy?: boolean;
  errors?: Record<string, string>;
  reason?: string | null;
  finding?: string | null;
  autoFocus?: boolean;
  submitLabel?: string;
  onName?: (value: string) => void;
  onUrl?: (value: string) => void;
  onSubmit?: React.FormEventHandler<HTMLFormElement>;
}) {
  return (
    <form className="add-app" onSubmit={onSubmit} noValidate>
      <div className="field">
        <label className="label" htmlFor="app-name">App name</label>
        <input
          id="app-name"
          className="input"
          value={name}
          onChange={onName && ((e) => onName(e.target.value))}
          readOnly={!onName}
          maxLength={60}
          autoFocus={autoFocus}
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? "app-name-err" : undefined}
        />
        {errors.name && <span id="app-name-err" className="error">{errors.name}</span>}
      </div>
      <div className="field">
        <label className="label" htmlFor="app-url">Address <span className="hint">optional</span></label>
        <input
          id="app-url"
          className="input"
          type="url"
          inputMode="url"
          value={url}
          onChange={onUrl && ((e) => onUrl(e.target.value))}
          readOnly={!onUrl}
          placeholder="https://example.com"
          aria-invalid={!!errors.url}
          aria-describedby={errors.url ? "app-url-err" : undefined}
        />
        {errors.url && <span id="app-url-err" className="error">{errors.url}</span>}
      </div>
      <div className="add-app-go">
        <button type={onSubmit ? "submit" : "button"} className="btn btn-primary" disabled={busy} aria-busy={busy}>
          {finding ? "Finding checks…" : busy ? "Adding…" : submitLabel}
        </button>
      </div>
      {finding && <p className="t-2 span-all" role="status">Added. Trying {finding} to suggest its first checks…</p>}
      {reason && <p className="error span-all" role="alert">{reason}</p>}
    </form>
  );
}
