import React from 'react';

export function renderHighlightedText(text) {
  if (!text || typeof text !== 'string') return text;

  const trendWords = /^(tăng|giảm|điều chỉnh|re-rating|bứt phá|rung lắc|luân chuyển|định giá lại|thu hẹp|mở rộng|hạ nhiệt|bật tăng|phục hồi|suy giảm)$/i;
  const posWords = /^(tích cực|bật tăng|hạ nhiệt|hỗ trợ|điểm tựa|cởi bỏ|phục hồi|hấp dẫn|đạt mục tiêu|đúng xu hướng|bứt phá|thuận lợi|cải thiện|tăng trưởng|củng cố|bảo toàn)$/i;
  const negWords = /^(tiêu cực|áp lực|bán ròng|rút ròng|rủi ro|suy giảm|thắt chặt|bán tháo|neo cao|đè nặng|lệch biên|cảnh báo|sốc|căng thẳng|giảm mạnh|điều chỉnh)$/i;
  const neuWords = /^(đi ngang|tích lũy|giằng co|ổn định|giữ vững|giữ nguyên|biên độ hẹp|kiểm soát|quan sát|thận trọng|phân hóa|rung lắc)$/i;

  const regex = /(\+[0-9][\d.,]*\s*(?:%|điểm phần trăm|điểm|USD\/thùng|USD|tỷ|σ|x)?|-[0-9][\d.,]*\s*(?:%|điểm phần trăm|điểm|USD\/thùng|USD|tỷ|σ|x)?|\b\d[\d.,]*\s*(?:%|điểm phần trăm|điểm|USD\/thùng|USD|tỷ|σ|x)?|re-rating|bật tăng|hạ nhiệt|bứt phá|điều chỉnh|rung lắc|luân chuyển|định giá lại|thu hẹp|mở rộng|phục hồi|suy giảm|tích cực|hỗ trợ|điểm tựa|cởi bỏ|hấp dẫn|đạt mục tiêu|đúng xu hướng|thuận lợi|cải thiện|tăng trưởng|củng cố|bảo toàn|tiêu cực|áp lực|bán ròng|rút ròng|rủi ro|thắt chặt|bán tháo|neo cao|đè nặng|lệch biên|cảnh báo|sốc|căng thẳng|giảm mạnh|đi ngang|tích lũy|giằng co|ổn định|giữ vững|giữ nguyên|biên độ hẹp|kiểm soát|quan sát|thận trọng|phân hóa|\btăng\b|\bgiảm\b|US10Y|DXY|S&P 500|Nasdaq|VN-Index|VN30|Fed|Brent|Xuất khẩu|Khu công nghiệp|Cảng biển|FDI|Positive Macro Shock)/gi;

  const parts = text.split(regex);

  return parts.map((part, i) => {
    if (!part) return null;
    const clean = part.trim();

    const isTrend = trendWords.test(clean);
    const trendStyle = isTrend ? ' italic underline decoration-slate-500 underline-offset-4' : '';

    // 1. Số dương (+) hoặc từ ngữ tích cực -> Xanh lá
    if (/^\+\d/.test(clean) || posWords.test(clean)) {
      return (
        <span key={i} className={`font-semibold text-emerald-400${trendStyle}`}>
          {part}
        </span>
      );
    }

    // 2. Số âm (-) hoặc từ ngữ tiêu cực -> Đỏ
    if (/^-\d/.test(clean) || negWords.test(clean)) {
      return (
        <span key={i} className={`font-semibold text-rose-400${trendStyle}`}>
          {part}
        </span>
      );
    }

    // 3. Số liệu trung tính hoặc từ ngữ đi ngang / ổn định -> Vàng hổ phách
    if (/^\d/.test(clean) || neuWords.test(clean)) {
      return (
        <span key={i} className={`font-semibold text-amber-300${trendStyle}`}>
          {part}
        </span>
      );
    }

    // 4. Từ chỉ xu hướng đơn thuần (tăng, giảm, luân chuyển...) -> In nghiêng + gạch chân trắng sáng
    if (isTrend) {
      return (
        <span key={i} className="font-semibold text-white italic underline decoration-sky-400 underline-offset-4">
          {part}
        </span>
      );
    }

    // 5. Từ khóa vĩ mô & nhóm ngành -> In đậm trắng sáng
    if (/^(US10Y|DXY|S&P 500|Nasdaq|VN-Index|VN30|Fed|Brent|Xuất khẩu|Khu công nghiệp|Cảng biển|FDI|Positive Macro Shock)$/i.test(clean)) {
      return (
        <span key={i} className="font-semibold text-white">
          {part}
        </span>
      );
    }

    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}
