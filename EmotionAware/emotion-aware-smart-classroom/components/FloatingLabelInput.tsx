'use client';

import React, { ReactNode, forwardRef } from 'react';

interface FloatingLabelInputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  icon?: ReactNode;
  hint?: string;
  error?: string;
}

export const FloatingLabelInput = forwardRef<
  HTMLInputElement,
  FloatingLabelInputProps
>(({ label, icon, hint, error, className = '', ...props }, ref) => {
  return (
    <div className="space-y-2 w-full">
      <div className="floating-label-wrapper">
        {icon ? (
          <div className="input-with-icon relative flex items-center">
            <input
              ref={ref}
              className={`form-input w-full ${error ? 'border-[var(--danger)]' : ''} ${className}`}
              placeholder=" "
              {...props}
            />
            <div className="input-icon w-5 h-5">
              {icon}
            </div>
            <label className="floating-label font-medium">
              {label}
            </label>
          </div>
        ) : (
          <>
            <input
              ref={ref}
              className={`form-input w-full ${error ? 'border-[var(--danger)]' : ''} ${className}`}
              placeholder=" "
              {...props}
            />
            <label className="floating-label font-medium">
              {label}
            </label>
          </>
        )}
      </div>

      {hint && !error && (
        <p className="text-xs text-[var(--muted-foreground)] mx-1">
          {hint}
        </p>
      )}

      {error && (
        <p className="text-xs text-[var(--danger)] mx-1 font-medium">
          {error}
        </p>
      )}
    </div>
  );
});

FloatingLabelInput.displayName = 'FloatingLabelInput';
