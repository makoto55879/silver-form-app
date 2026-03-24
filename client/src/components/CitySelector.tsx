// ========================================
// 市区町村選択コンポーネント
// 主要都市ボタン一覧 + 直接入力
// ========================================

import React, { useState } from "react";
import { CITY_LIST } from "../types";
import { useKeyboardFocus } from "../hooks/useKeyboard";

interface CitySelectorProps {
  value: string;
  onChange: (value: string) => void;
}

const CitySelector: React.FC<CitySelectorProps> = ({ value, onChange }) => {
  const [showCustomInput, setShowCustomInput] = useState(
    value !== "" && !CITY_LIST.includes(value)
  );
  const { handleFocus } = useKeyboardFocus();

  const handleCitySelect = (city: string) => {
    onChange(city);
    setShowCustomInput(false);
  };

  const handleOtherClick = () => {
    setShowCustomInput(true);
    onChange("");
  };

  return (
    <div className="mb-5">
      <label className="form-label">在住市区町村</label>

      {/* 主要都市ボタン一覧 */}
      <div className="flex flex-wrap gap-2 mb-3">
        {CITY_LIST.map((city) => (
          <button
            key={city}
            type="button"
            onClick={() => handleCitySelect(city)}
            className={`
              px-4 py-2 rounded-lg border-2 font-medium text-base
              transition-all duration-100
              ${value === city && !showCustomInput
                ? "bg-orange-500 border-orange-500 text-white shadow-md"
                : "bg-white border-gray-300 text-gray-700 hover:border-orange-300 hover:bg-orange-50"
              }
            `}
          >
            {value === city && !showCustomInput ? "✓ " : ""}{city}
          </button>
        ))}

        {/* その他ボタン */}
        <button
          type="button"
          onClick={handleOtherClick}
          className={`
            px-4 py-2 rounded-lg border-2 font-medium text-base
            transition-all duration-100
            ${showCustomInput
              ? "bg-orange-500 border-orange-500 text-white shadow-md"
              : "bg-white border-gray-300 text-gray-700 hover:border-orange-300 hover:bg-orange-50"
            }
          `}
        >
          ✏️ その他（直接入力）
        </button>
      </div>

      {/* 直接入力フィールド */}
      {showCustomInput && (
        <div className="mt-2">
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onFocus={handleFocus}
            placeholder="市区町村名を入力してください"
            className="w-full text-lg px-4 py-3 border-2 border-orange-400 rounded-lg
                       focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
            autoFocus
            maxLength={50}
          />
        </div>
      )}

      {/* 選択済み表示 */}
      {value && !showCustomInput && (
        <p className="text-base text-orange-600 font-medium mt-1">
          ✓ 選択中: {value}
        </p>
      )}
    </div>
  );
};

export default CitySelector;
