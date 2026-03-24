// ========================================
// ダイヤル入力コンポーネント（年齢・枚数など）
// ＋/－ボタンで値を増減。長押しで連続変更。
// ========================================

import React, { useRef, useCallback } from "react";

interface DialInputProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  unit?: string;
  step?: number;
}

const DialInput: React.FC<DialInputProps> = ({
  label,
  value,
  onChange,
  min = 0,
  max = 999,
  unit = "",
  step = 1,
}) => {
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clamp = (v: number) => Math.min(max, Math.max(min, v));

  const increment = useCallback(() => {
    onChange(clamp(value + step));
  }, [value, step, min, max, onChange]);

  const decrement = useCallback(() => {
    onChange(clamp(value - step));
  }, [value, step, min, max, onChange]);

  // 長押し処理（500ms後に連続変更開始）
  const startLongPress = (fn: () => void) => {
    fn();
    timeoutRef.current = setTimeout(() => {
      intervalRef.current = setInterval(fn, 100);
    }, 500);
  };

  const stopLongPress = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (intervalRef.current) clearInterval(intervalRef.current);
  };

  return (
    <div className="mb-5">
      <label className="form-label">{label}</label>
      <div className="flex items-center gap-4">
        {/* マイナスボタン */}
        <button
          type="button"
          onMouseDown={() => startLongPress(decrement)}
          onMouseUp={stopLongPress}
          onMouseLeave={stopLongPress}
          onTouchStart={(e) => { e.preventDefault(); startLongPress(decrement); }}
          onTouchEnd={stopLongPress}
          disabled={value <= min}
          className="dial-btn disabled:opacity-30"
          aria-label={`${label}を減らす`}
        >
          −
        </button>

        {/* 値表示 */}
        <div className="dial-value">
          {value}
          {unit && <span className="text-xl font-normal ml-1 text-gray-500">{unit}</span>}
        </div>

        {/* プラスボタン */}
        <button
          type="button"
          onMouseDown={() => startLongPress(increment)}
          onMouseUp={stopLongPress}
          onMouseLeave={stopLongPress}
          onTouchStart={(e) => { e.preventDefault(); startLongPress(increment); }}
          onTouchEnd={stopLongPress}
          disabled={value >= max}
          className="dial-btn disabled:opacity-30"
          aria-label={`${label}を増やす`}
        >
          ＋
        </button>
      </div>
      <p className="text-sm text-gray-400 mt-1">
        範囲: {min}〜{max}{unit}　長押しで連続変更
      </p>
    </div>
  );
};

export default DialInput;
