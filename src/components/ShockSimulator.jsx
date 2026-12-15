import React from 'react';
import { Sliders, RotateCcw, ArrowUpRight, ArrowDownRight } from 'lucide-react';

export default function ShockSimulator({
  fxShock, setFxShock,
  dxyShock, setDxyShock,
  us10yShock, setUs10yShock,
  liquidityShock, setLiquidityShock,
  resetShocks,
  baseTarget,
  simulatedTarget,
  totalPointAdjustment,
  prevMonthClose
}) {
  const expectedReturn = (((simulatedTarget - prevMonthClose) / prevMonthClose) * 100).toFixed(2);
  const isPositive = Number(expectedReturn) >= 0;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Sliders className="w-5 h-5 text-emerald-400" />
              <span>Giả Lập Cú Sốc & Kiểm Tra Độ Nhạy</span>
            </h2>
            <p className="text-xs text-slate-400">Kéo thanh trượt để xem VN-Index thay đổi ngay bên dưới</p>
          </div>
          <button onClick={resetShocks} className="flex items-center gap-1 text-xs bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 rounded-lg text-slate-200">
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Mặc định</span>
          </button>
        </div>

        {/* HỘP HIỂN THỊ KẾT QUẢ TRỰC TIẾP NGAY TRONG KHUNG */}
        <div className="bg-slate-950 border border-emerald-500/30 rounded-xl p-4 mb-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Dự báo VN-Index sau cú sốc</p>
            <div className="flex items-baseline gap-2.5 mt-1">
              <span className="text-3xl font-bold text-white font-mono">{simulatedTarget.toLocaleString()}</span>
              <span className={`inline-flex items-center text-xs font-mono font-semibold px-2 py-0.5 rounded ${isPositive ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'}`}>
                {isPositive ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                {expectedReturn}%
              </span>
            </div>
          </div>

          <div className="text-right">
            <p className="text-[11px] text-slate-400">Tác động ròng</p>
            <p className={`text-lg font-mono font-bold mt-1 ${totalPointAdjustment > 0 ? 'text-emerald-400' : totalPointAdjustment < 0 ? 'text-rose-400' : 'text-slate-400'}`}>
              {totalPointAdjustment > 0 ? `+${totalPointAdjustment} điểm` : `${totalPointAdjustment} điểm`}
            </p>
            <p className="text-[11px] text-slate-500">Gốc: {baseTarget}</p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-slate-300">Cú sốc Tỷ giá USD/VND (%)</span>
              <span className="font-mono text-emerald-400">{fxShock > 0 ? `+${fxShock}%` : `${fxShock}%`}</span>
            </div>
            <input type="range" min="-1.5" max="2.5" step="0.1" value={fxShock} onChange={(e) => setFxShock(parseFloat(e.target.value))} className="w-full accent-emerald-500 cursor-pointer" />
          </div>

          <div>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-slate-300">Cú sốc Chỉ số DXY (%)</span>
              <span className="font-mono text-emerald-400">{dxyShock > 0 ? `+${dxyShock}%` : `${dxyShock}%`}</span>
            </div>
            <input type="range" min="-3.0" max="3.0" step="0.2" value={dxyShock} onChange={(e) => setDxyShock(parseFloat(e.target.value))} className="w-full accent-emerald-500 cursor-pointer" />
          </div>

          <div>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-slate-300">Biến động Lợi suất US10Y (%)</span>
              <span className="font-mono text-emerald-400">{us10yShock > 0 ? `+${us10yShock}%` : `${us10yShock}%`}</span>
            </div>
            <input type="range" min="-0.5" max="0.5" step="0.05" value={us10yShock} onChange={(e) => setUs10yShock(parseFloat(e.target.value))} className="w-full accent-emerald-500 cursor-pointer" />
          </div>

          <div>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-slate-300">Bơm/Hút thanh khoản & Khối ngoại</span>
              <span className="font-mono text-emerald-400">{liquidityShock > 0 ? `+${liquidityShock}đv` : `${liquidityShock}đv`}</span>
            </div>
            <input type="range" min="-2.0" max="2.0" step="0.2" value={liquidityShock} onChange={(e) => setLiquidityShock(parseFloat(e.target.value))} className="w-full accent-emerald-500 cursor-pointer" />
          </div>
        </div>
      </div>
    </div>
  );
}
