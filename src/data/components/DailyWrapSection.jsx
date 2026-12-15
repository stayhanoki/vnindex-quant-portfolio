import React, { useState } from 'react';
import { CalendarCheck, Activity, ArrowUpRight, ArrowDownRight, History } from 'lucide-react';
import wrapsData from '../data/dailyWraps.json';

export default function DailyWrapSection() {
  const [selectedIdx, setSelectedIdx] = useState(0);
  if (!wrapsData || wrapsData.length === 0) return null;

  const activeWrap = wrapsData[selectedIdx];
  const isUp = activeWrap.changePoints >= 0;

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div>
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <CalendarCheck className="w-5 h-5 text-emerald-400" />
            Tổng Kết Phiên Giao Dịch & Đối Chiếu Mô Hình (15:30)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">Theo dõi vị thế điểm số từng phiên trong biên độ dự báo của tháng</p>
        </div>

        {/* Bộ chọn ngày phiên giao dịch */}
        <div className="flex items-center gap-2 overflow-x-auto">
          <History className="w-4 h-4 text-slate-500 shrink-0" />
          {wrapsData.slice(0, 5).map((item, idx) => (
            <button
              key={item.date}
              onClick={() => setSelectedIdx(idx)}
              className={`px-2.5 py-1 text-xs font-mono rounded-lg border transition ${
                selectedIdx === idx
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 font-semibold'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.date}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Cột trái: Dữ liệu chốt phiên & Thanh đo vị thế mô hình */}
        <div className="lg:col-span-5 bg-slate-950/60 border border-slate-800 p-4 rounded-xl space-y-4">
          <div className="flex items-baseline justify-between">
            <div>
              <p className="text-xs text-slate-400">VN-Index Chốt Phiên ({activeWrap.date})</p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-bold text-white">{activeWrap.vnindexClose}</span>
                <span className={`inline-flex items-center text-xs font-mono font-semibold ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {isUp ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                  {activeWrap.changePoints > 0 ? `+${activeWrap.changePoints}` : activeWrap.changePoints} ({activeWrap.changePercent}%)
                </span>
              </div>
            </div>
            <div className="text-right text-xs">
              <p className="text-slate-400">Thanh khoản / MA20</p>
              <p className="font-mono font-semibold text-sky-400 mt-1">{activeWrap.volumeRatioMA20}%</p>
            </div>
          </div>

          {/* Thanh tiến độ vị thế trong vùng tin cậy 95% */}
          <div className="pt-2">
            <div className="flex justify-between text-[11px] text-slate-400 mb-1.5">
              <span>Cận dưới: {activeWrap.modelComparison.range95[0]}</span>
              <span className="text-emerald-400 font-medium">Mục tiêu: {activeWrap.modelComparison.monthlyTarget}</span>
              <span>Cận trên: {activeWrap.modelComparison.range95[1]}</span>
            </div>
            <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden relative">
              <div
                className="h-full bg-gradient-to-r from-sky-500 to-emerald-400 rounded-full transition-all duration-300"
                style={{ width: `${activeWrap.modelComparison.positionPercent}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5 text-right">
              Vị thế hiện tại: <strong className="text-slate-200">{activeWrap.modelComparison.positionPercent}%</strong> biên độ tháng
            </p>
          </div>
        </div>

        {/* Cột phải: Tóm tắt & Nhận định Chuyên gia */}
        <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
          <div className="bg-slate-950/60 border border-slate-800 p-4 rounded-xl">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-sky-400" /> Diễn Biến Tự Động Hóa
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">{activeWrap.autoSummary}</p>
          </div>

          <div className="bg-emerald-950/20 border border-emerald-500/30 p-4 rounded-xl">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400 mb-1">
              Góc Nhìn Chuyên Gia Sau Phiên (Analyst Review)
            </h3>
            <p className="text-sm text-slate-100 leading-relaxed">
              {activeWrap.analystTakeaway.replace('[CHỜ DUYỆT]', '').trim()}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
