import { useState } from 'react';

export default function PasswordField({
  id,
  name,
  label,
  value,
  onChange,
  autoComplete,
  error,
  describedBy,
  required = true
}) {
  const [visible, setVisible] = useState(false);
  const errorId = error ? `${id}-error` : undefined;
  const descriptionIds = [describedBy, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="settings-password-field">
      <label htmlFor={id}>{label}</label>
      <div className="settings-password-control">
        <input
          id={id}
          className="settings-password-input"
          type={visible ? 'text' : 'password'}
          name={name}
          autoComplete={autoComplete}
          maxLength={256}
          value={value}
          onChange={onChange}
          aria-invalid={Boolean(error)}
          aria-describedby={descriptionIds}
          required={required}
        />
        <button
          type="button"
          className="settings-password-toggle"
          aria-label={`${visible ? 'Ẩn' : 'Hiện'} ${label.toLowerCase()}`}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            {visible ? (
              <>
                <path d="m3 3 18 18" />
                <path d="M10.6 6.2A10.7 10.7 0 0 1 12 6c6.2 0 9.5 6 9.5 6a16 16 0 0 1-3.1 3.8M6.2 6.8C3.8 8.3 2.5 12 2.5 12s3.3 6 9.5 6c1.1 0 2.1-.2 3-.5" />
              </>
            ) : (
              <>
                <path d="M2.5 12s3.3-6 9.5-6 9.5 6 9.5 6-3.3 6-9.5 6-9.5-6-9.5-6Z" />
                <circle cx="12" cy="12" r="2.5" />
              </>
            )}
          </svg>
          <span>{visible ? 'Ẩn' : 'Hiện'}</span>
        </button>
      </div>
      {error && <p className="settings-field-error" id={errorId}>{error}</p>}
    </div>
  );
}
