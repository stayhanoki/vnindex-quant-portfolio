import React from 'react';

export function renderHighlightedText(text) {
  if (!text || typeof text !== 'string') return text;
  const regex = /([+-]?\d[\d.,]*\s*(?:%|điểm phần trăm|điểm|USD\/thùng|USD|tỷ|σ|x)?|US10Y|DXY|S&P 500|Nasdaq|VN-Index|VN30|Fed|Brent|Xuất khẩu|Dệt may|Thủy sản|Gỗ|FDI|Khu công nghiệp|Cảng biển|Re-rating|Positive Macro Shock|khối ngoại|tỷ giá|lợi suất)/g;
  const parts = text.split(regex);
  return parts.map((part, i) => {
    if (!part) return null;
    if (/^[+-]?\d/.test(part.trim())) {
      return <span key={i} className="font-mono font-semibold text-amber-300 bg-amber-500/10 px-1 py-0.5 rounded">{part}</span>;
    }
    if (regex.test(part)) {
      regex.lastIndex = 0;
      return <span key={i} className="font-semibold text-white">{part}</span>;
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}
