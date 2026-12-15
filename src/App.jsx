import React, { useState, useMemo } from 'react';
import {
  ComposedChart, Line, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine, Cell
} from 'recharts';
import {
  TrendingUp, Sliders, Github, Linkedin, RotateCcw,
  ShieldCheck, ArrowUpRight, ArrowDownRight, Cpu, CheckCircle2, AlertTriangle
} from 'lucide-react';
import modelData from './data/monthlyModelData.json';
import OvernightBriefCard from './components/OvernightBriefCard';
import DailyWrapSection from './components/DailyWrapSection';
import ShockSimulator from './components/ShockSimulator';

export default function App() {
  const {
    metadata,
    currentCycle,
    modelCoefficients,
    trajectory,
    shapAttribution,
    analystCommentary,
    liveTrackRecord
  } = modelData;

  const [fxShock, setFxShock] = useState(0);
  const [dxyShock, setDxyShock] = useState(0);
  const [us10yShock, setUs10yShock] = useState(0);
  const [liquidityShock, setLiquidityShock] = useState(0);

  const resetShocks = () => {
    setFxShock(0);
    setDxyShock(0);
    setUs10yShock(0);
    setLiquidityShock(0);
  };

  const totalPointAdjustment = useMemo(() => {
    return Math.round(
      fxShock * modelCoefficients.usdvndShock +
      dxyShock * modelCoefficients.dxyShock +
      us10yShock * modelCoefficients.us10yShock +
      liquidityShock * modelCoefficients.liquidityBoost
    );
  }, [fxShock, dxyShock, us10yShock, liquidityShock, modelCoefficients]);

  const simulatedTarget = Math.round(currentCycle.targetPoint + totalPointAdjustment);
  const expectedReturn = (((simulatedTarget - metadata.prevMonthClose) / metadata.prevMonthClose) * 100).toFixed(2);
  const isPositive = Number(expectedReturn) >= 0;

  const chartData = useMemo(() => {
    return trajectory.map((item, idx) => {
      if (idx === trajectory.length - 1) {
        return {
          ...item,
          simulated: simulatedTarget,
          band95: item.band95
            ? [item.band95[0] + totalPointAdjustment, item.band95[1] + totalPointAdjustment]
            : null
        };
      }
      return { ...item, simulated: item.actual };
    });
  }, [trajectory, simulatedTarget, totalPointAdjustment]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded">
                QUANT & MACRO RESEARCH DESK
              </span>
              <span className="text-xs text-slate-400">Cập nhật: {metadata.lastUpdated}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-white mt-1">
              Hệ Thống Dự Báo Động VN-Index & Nhật Ký Giao Dịch Định Lượng
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <a href="https://github.com" target="_blank" rel="noreferrer" className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700 transition">
              <Github className="w-4 h-4" />
              <span>GitHub</span>
            </a>
            <a href="https://linkedin.com" target="_blank" rel="noreferrer" className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-lg transition">
              <Linkedin className="w-4 h-4" />
              <span>Analyst Profile</span>
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <span className="text-slate-400">Chu kỳ tháng {currentCycle.month}:</span>
            <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
              {currentCycle.stage === 'INITIAL_LOCK' && 'Nhịp 1: Đã khóa nhận định đầu tháng'}
              {currentCycle.stage === 'MID_MONTH_REVISION' && 'Nhịp 2: Đang hiệu chỉnh giữa tháng'}
              {currentCycle.stage === 'POST_MORTEM' && 'Nhịp 3: Hậu kiểm & Phân rã cuối tháng'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {currentCycle.shockMonitor?.map((s, i) => (
              <span key={i} className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded border ${s.alert ? 'bg-rose-500/10 border-rose-500/30 text-rose-300' : 'bg-slate-950 border-slate-800 text-slate-300'}`}>
                {s.alert ? <AlertTriangle className="w-3.5 h-3.5 text-rose-400" /> : <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                {s.indicator}: <strong>{s.value}</strong> ({s.zScore}σ)
              </span>
            ))}
          </div>
        </div>

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl">
            <p className="text-xs uppercase text-slate-400">VN-Index Hiện Tại</p>
            <p className="text-2xl font-bold text-white mt-1">{metadata.currentVnIndex}</p>
            <p className="text-xs text-slate-400 mt-2">Chốt tháng trước: {metadata.prevMonthClose}</p>
          </div>

          <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl">
            <p className="text-xs uppercase text-slate-400">Mục Tiêu Cuối Tháng (Mô Phỏng)</p>
            <div className="flex items-baseline gap-2 mt-1">
              <p className="text-2xl font-bold text-white">{simulatedTarget}</p>
              <span className={`inline-flex items-center text-xs font-semibold px-1.5 py-0.5 rounded ${isPositive ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
                {isPositive ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                {expectedReturn}%
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-2">Biên độ 68%: {currentCycle.range68[0]} – {currentCycle.range68[1]}</p>
          </div>

          <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl">
            <p className="text-xs uppercase text-slate-400">Vùng Tin Cậy 95% (GARCH)</p>
            <p className="text-xl font-bold text-sky-400 mt-1">{currentCycle.range95[0]} – {currentCycle.range95[1]}</p>
            <p className="text-xs text-slate-400 mt-2">Ngưỡng kích hoạt sốc: &gt; 1.5σ</p>
          </div>

          <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl">
            <p className="text-xs uppercase text-slate-400">Kiến Trúc Mô Hình</p>
            <p className="text-lg font-bold text-slate-100 mt-1 truncate">{metadata.modelVersion}</p>
            <p className="text-xs text-slate-400 mt-2">Nguồn: Vnstock & FRED API</p>
          </div>
        </section>

        <OvernightBriefCard />

        <DailyWrapSection />
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-1">
              <TrendingUp className="w-5 h-5 text-emerald-400" />
              Quỹ Đạo VN-Index & Vùng Tin Cậy GARCH 95%
            </h2>
            <p className="text-xs text-slate-400 mb-4">Đường nét đứt thể hiện kịch bản điều chỉnh khi kéo thanh giả lập cú sốc bên phải</p>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} />
                  <YAxis domain={['auto', 'auto']} stroke="#94a3b8" fontSize={12} />
                  <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }} />
                  <Area type="monotone" dataKey="band95" fill="#10b981" fillOpacity={0.15} stroke="none" name="Vùng tin cậy 95%" />
                  <Line type="monotone" dataKey="actual" stroke="#38bdf8" strokeWidth={2.5} dot={{ r: 4 }} name="Thực tế / Hiện tại" />
                  <Line type="monotone" dataKey="simulated" stroke="#10b981" strokeDasharray="4 4" strokeWidth={2.5} dot={{ r: 4 }} name="Mục tiêu Mô phỏng" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-4 bg-slate-950/70 border border-slate-800 p-4 rounded-lg text-xs text-slate-300 space-y-1.5">
              <p><strong className="text-emerald-400">Luận điểm đầu tháng:</strong> {analystCommentary.initialThesis.replace('[CHỜ DUYỆT]', '').trim()}</p>
              <p><strong className="text-sky-400">Ghi chú giữa tháng:</strong> {analystCommentary.midMonthAdjustment}</p>
            </div>
          </div>

          <div className="lg:col-span-5"><ShockSimulator fxShock={fxShock} setFxShock={setFxShock} dxyShock={dxyShock} setDxyShock={setDxyShock} us10yShock={us10yShock} setUs10yShock={setUs10yShock} liquidityShock={liquidityShock} setLiquidityShock={setLiquidityShock} resetShocks={resetShocks} baseTarget={currentCycle.targetPoint} simulatedTarget={simulatedTarget} totalPointAdjustment={totalPointAdjustment} prevMonthClose={metadata.prevMonthClose} /></div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-6">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-1">
              <Cpu className="w-5 h-5 text-sky-400" />
              <span>Phân Rã Động Lực (SHAP)</span>
            </h2>
            <p className="text-xs text-slate-400 mb-4">Đóng góp (điểm VN-Index) của các nhân tố trễ t-1</p>

            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={shapAttribution} layout="vertical" margin={{ left: 10, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                  <XAxis type="number" stroke="#94a3b8" fontSize={12} />
                  <YAxis dataKey="feature" type="category" width={160} stroke="#cbd5e1" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155' }} />
                  <ReferenceLine x={0} stroke="#64748b" />
                  <Bar dataKey="impact" radius={[0, 4, 4, 0]}>
                    {shapAttribution.map((entry, index) => (
                      <Cell key={index} fill={entry.impact >= 0 ? '#10b981' : '#f43f5e'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-1">
              <ShieldCheck className="w-5 h-5 text-sky-400" />
              <span>Sổ Cái Kiểm Chứng Minh Bạch (Public Track Record)</span>
            </h2>
            <p className="text-xs text-slate-400 mb-4">Đối chiếu nhận định đầu tháng, hiệu chỉnh giữa tháng và đóng cửa thực tế</p>

            <div className="space-y-2">
              <div className="grid grid-cols-6 gap-2 px-3 py-2 text-xs uppercase bg-slate-800/70 text-slate-400 rounded-lg font-semibold">
                <div>Tháng</div>
                <div>Đầu tháng</div>
                <div className="col-span-2">Giữa tháng</div>
                <div>Thực tế</div>
                <div>Kết quả</div>
              </div>
              {liveTrackRecord.map((row, idx) => (
                <div key={idx} className="grid grid-cols-6 gap-2 items-center px-3 py-2.5 text-sm bg-slate-950/50 border border-slate-800/60 rounded-lg text-slate-300">
                  <div className="font-mono font-semibold text-white">{row.month}</div>
                  <div className="font-mono">{row.initialTarget}</div>
                  <div className="col-span-2 text-xs text-slate-400">{row.midRevision}</div>
                  <div className="font-mono font-semibold text-sky-400">{row.actualClose} ({row.errorPct})</div>
                  <div>
                    <span className="px-2 py-0.5 text-xs rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      {row.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
