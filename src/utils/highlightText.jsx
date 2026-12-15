import React from 'react';

export function renderHighlightedText(text) {
  if (!text || typeof text !== 'string') return text;

  const trendRegex = /^(giảm mạnh|bật tăng|re-rating|bứt phá|phục hồi|suy giảm|hạ nhiệt|tích cực|tiêu cực|phân hóa|giằng co|tích lũy|mở rộng|thu hẹp|không đồng pha|tăng|giảm)$/i;
  const regex = /(\+[0-9][\d.,]*\s*(?:%|điểm phần trăm|điểm|USD\/thùng|USD|tỷ|σ|x)?|-[0-9][\d.,]*\s*(?:%|điểm phần trăm|điểm|USD\/thùng|USD|tỷ|σ|x)?|\b\d[\d.,]*\s*(?:%|điểm phần trăm|điểm|USD\/thùng|USD|tỷ|σ|x)?|giảm mạnh|bật tăng|re-rating|bứt phá|phục hồi|suy giảm|hạ nhiệt|tích cực|tiêu cực|phân hóa|giằng co|tích lũy|mở rộng|thu hẹp|không đồng pha|\btăng\b|\bgiảm\b)/gi;

  const parts = text.split(regex);

  return parts.map((part, i) => {
    if (!part) return null;
    const clean = part.trim();
    const prevContext = (parts[i - 1] || '').toLowerCase();

    if (trendRegex.test(clean)) {
      return (
        <span key={i} className="italic underline decoration-slate-400 underline-offset-4 font-semibold text-slate-100">
          {part}
        </span>
      );
    }

    if (/^[+-]?\d/.test(clean)) {
      const numVal = parseFloat(clean.replace(/,/g, ''));
      const isGood =
        /^\+/.test(clean) ||
        prevContext.includes('còn ') ||
        prevContext.includes('mục tiêu') ||
        (clean === '20%' && prevContext.includes('xuống'));

      const isBad =
        /^-/.test(clean) ||
        prevContext.includes('từ ') ||
        prevContext.includes('us10y') ||
        prevContext.includes('dxy') ||
        prevContext.includes('áp lực') ||
        (numVal === 4.86 || numVal === 35 || numVal === 107.85);

      if (isGood && !isBad) {
        return <strong key={i} className="font-bold text-emerald-400">{part}</strong>;
      }
      if (isBad) {
        return <strong key={i} className="font-bold text-rose-400">{part}</strong>;
      }
      return <strong key={i} className="font-bold text-white">{part}</strong>;
    }

    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}
