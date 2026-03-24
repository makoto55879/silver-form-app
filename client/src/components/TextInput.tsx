// ========================================
// テキスト入力コンポーネント
// タッチキーボード対応・高齢者向け大型入力
// ========================================

import React from "react";
import { useKeyboardFocus } from "../hooks/useKeyboard";

interface TextInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  type?: "text" | "tel" | "email";
  maxLength?: number;
  autoFocus?: boolean;
}

const TextInput: React.FC<TextInputProps> = ({
  label,
  value,
  onChange,
  placeholder = "",
  required = false,
  error,
  hint,
  type = "text",
  maxLength,
  autoFocus = false,
}) => {
  const { handleFocus } = useKeyboardFocus();

  return (
    <div className="mb-5">
      <label className="form-label">
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={handleFocus}
        placeholder={placeholder}
        maxLength={maxLength}
        autoFocus={autoFocus}
        className={`
          w-full text-xl px-4 py-4 rounded-xl border-2
          focus:outline-none focus:ring-3 focus:ring-orange-100
          transition-colors duration-100
          ${error
            ? "border-red-400 focus:border-red-500 bg-red-50"
            : "border-gray-300 focus:border-orange-400 bg-white"
          }
        `}
        aria-required={required}
        aria-invalid={!!error}
        aria-describedby={error ? `${label}-error` : hint ? `${label}-hint` : undefined}
      />
      {hint && !error && (
        <p id={`${label}-hint`} className="text-sm text-gray-400 mt-1">{hint}</p>
      )}
      {error && (
        <p id={`${label}-error`} className="form-error">{error}</p>
      )}
      {maxLength && (
        <p className="text-sm text-gray-400 text-right mt-1">
          {value.length}/{maxLength}文字
        </p>
      )}
    </div>
  );
};

export default TextInput;
