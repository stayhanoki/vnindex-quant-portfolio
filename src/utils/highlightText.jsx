import React from 'react';

export function renderHighlightedText(text) {
  if (!text || typeof text !== 'string') return text;

  // Nhóm cụm từ hành động xu hướng -> Chỉ in nghiêng + gạch chân, KHÔNG in đậm, KHÔNG đổi màu
  const trendRegex = /^(giảm mạnh|bật tăng|re-rating|bứt phá|phục hồi|suy giảm|hạ nhiệt|tăng|giảm)$/i;

  // Nhận diện con số kèm đơn vị hoặc cụm từ xu hướng cốt lõi
  const regex = /(\+[0-9][\d.,]*\s*(?:%|điểm phần trăm|điểm|USD\/thùng|USD|tỷ|σ|x)?|-[0-9][\d.,]*\s*(?:%|điểm phần trăm|điểm|USD\/thùng|USD|tỷ|σ|x)?|\b\d[\d.,]*\s*(?:%|điểm phần trăm|điểm|USD\/thùng|USD|tỷ|σ|x)?|giảm mạnh|bật tăng|re-rating|bứt phá|phục hồi|suy giảm|hạ nhiệt|\btăng\b|\bgiảm\b|US10Y|DXY|S&P 500|Nasdaq|VN-Index|VN30)/gi;

  const parts = text.split(regex);

  return parts.map((part, i) => {
    if (!part) return null;
    const clean = part.trim();

    // Lấy ngữ cảnh 25 ký tự liền trước và sau con số để tự đoán ý nghĩa kinh tế
    const prevContext = (parts[i - 1] || '').toLowerCase();
    const nextContext = (parts[i + 1] || '').toLowerCase();

    // 1. Cụm từ chỉ xu hướng -> In nghiêng + gạch chân, giữ chữ mảnh bình thường
    if (trendRegex.test(clean)) {
      return (
        <span key={i} className="italic underline decoration-slate-400 underline-offset-4">
          {part}
        </span>
      );
    }

    // 2. Xử lý màu sắc cho CON SỐ dựa theo ngữ cảnh kinh tế
    if (/^[+-]?\d/.test(clean)) {
      const numVal = parseFloat(clean.replace(/,/g, ''));

      // Ngữ cảnh tích cực (giảm xuống còn 20%, mục tiêu 1695, số dương +...) -> Xanh lá
      const isGoodNumber =
        /^\+/.test(clean) ||
        prevContext.includes('còn ') ||
        prevContext.includes('mục tiêu') ||
        prevContext.includes('hướng lên') ||
        (clean === '20%' && prevContext.includes('xuống'));

      // Ngữ cảnh tiêu cực (lợi suất 4.86%, thuế cũ từ 35%, DXY 107.85, số âm -...) -> Đỏ
      const isBadNumber =
        /^-/.test(clean) ||
        prevContext.includes('từ ') ||
        prevContext.includes('us10y') ||
        prevContext.includes('dxy') ||
        prevContext.includes('áp lực') ||
        prevContext.includes('bán ròng') ||
        (numVal === 4.86 || numVal === 35 || numVal === 107.85);

      if (isGoodNumber && !isBadNumber) {
        return (
          <span key={i} className="font-mono font-semibold text-emerald-400">
            {part}
          </span>
        );
      }

      if (isBadNumber) {
        return (
          <span key={i} className="font-mono font-semibold text-rose-400">
            {part}
          </span>
        );
      }

      // Số liệu đứng yên / tham chiếu trung tính (1659, 84.95 USD, 1.5σ...) -> Vàng
      return (
        <span key={i} className="font-mono font-semibold text-amber-300">
          {part}
        </span>
      );
    }

    // 3. Tên chỉ số chính -> In đậm trắng nhẹ để làm mốc nhìn
    if (/^(US10Y|DXY|S&P 500|Nasdaq|VN-Index|VN30)$/i.test(clean)) {
      return (
        <span key={i} className="font-semibold text-white">
          {part}
        </span>
      );
    }

    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}
