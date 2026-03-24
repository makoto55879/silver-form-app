// ========================================
// 性別ラジオボタンコンポーネント
// 大きなボタン形式で選択しやすく
// ========================================

import React from "react";
import type { Gender } from "../types";

interface GenderRadioProps {
  value: Gender;
  onChange: (value: Gender) => void;
}

const OPTIONS: { value: Gender; label: string; emoji: string; color: string }[] = [
  { value: "male",   label: "男性",   emoji: "👨", color: "blue"  },
  { value: "female", label: "女性",   emoji: "👩", color: "pink"  },
  { value: "other",  label: "その他", emoji: "🧑", color: "gray"  },
];

const COLOR_MAP = {
  blue: {
    selected: "bg-blue-500 border-blue-500 text-white shadow-md",
    unselected: "bg-white border-gray-300 text-gray-600 hover:border-blue-300 hover:bg-blue-50",
  },
  pink: {
    selected: "bg-pink-500 border-pink-500 text-white shadow-md",
    unselected: "bg-white border-gray-300 text-gray-600 hover:border-pink-300 hover:bg-pink-50",
  },
  gray: {
    selected: "bg-gray-500 border-gray-500 text-white shadow-md",
    unselected: "bg-white border-gray-300 text-gray-600 hover:border-gray-400 hover:bg-gray-50",
  },
};

const GenderRadio: React.FC<GenderRadioProps> = ({ value, onChange }) => {
  return (
    <div className="mb-5">
      <label className="form-label">性別</label>
      <div className="flex gap-3">
        {OPTIONS.map((opt) => {
          const isSelected = value === opt.value;
          const colors = COLOR_MAP[opt.color as keyof typeof COLOR_MAP];
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className={`
                flex-1 flex flex-col items-center gap-2
                py-4 px-3 rounded-xl border-2
                font-bold text-lg
                transition-all duration-100
                min-h-[80px]
                ${isSelected ? colors.selected : colors.unselected}
              `}
              aria-pressed={isSelected}
            >
              <span className="text-3xl">{opt.emoji}</span>
              <span>{opt.label}</span>
              {isSelected && (
                <span className="text-xs opacity-80">✓ 選択中</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default GenderRadio;
