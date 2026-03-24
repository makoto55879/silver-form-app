// ========================================
// 在住区分ラジオボタン（村内・村外）
// 高知県日高村内在住か、それ以外かを選択
// ========================================

import React from "react";
import type { ResidenceType } from "../types";

interface ResidenceRadioProps {
  value: ResidenceType;
  onChange: (value: ResidenceType) => void;
}

const OPTIONS: { value: ResidenceType; label: string; sub: string; emoji: string }[] = [
  {
    value: "in_village",
    label: "村内",
    sub: "高知県日高村在住",
    emoji: "🏘️",
  },
  {
    value: "out_of_village",
    label: "村外",
    sub: "日高村以外にお住まい",
    emoji: "🗺️",
  },
];

const ResidenceRadio: React.FC<ResidenceRadioProps> = ({ value, onChange }) => {
  return (
    <div className="mb-5">
      <label className="form-label">在住区分</label>
      <div className="flex gap-4">
        {OPTIONS.map((opt) => {
          const isSelected = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className={`
                flex-1 flex flex-col items-center gap-2
                py-5 px-4 rounded-xl border-2
                font-bold text-lg
                transition-all duration-100
                min-h-[100px]
                ${isSelected
                  ? "bg-orange-500 border-orange-500 text-white shadow-lg scale-[1.02]"
                  : "bg-white border-gray-300 text-gray-700 hover:border-orange-300 hover:bg-orange-50"
                }
              `}
              aria-pressed={isSelected}
            >
              <span className="text-4xl">{opt.emoji}</span>
              <span className="text-2xl font-black">{opt.label}</span>
              <span className={`text-sm font-normal ${isSelected ? "text-orange-100" : "text-gray-500"}`}>
                {opt.sub}
              </span>
              {isSelected && (
                <span className="text-sm font-bold text-orange-100">✓ 選択中</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default ResidenceRadio;
