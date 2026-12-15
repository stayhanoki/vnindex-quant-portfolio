import React, { useState } from 'react';
import { Moon, Clock, Globe, TrendingUp, TrendingDown, ShieldAlert, Compass, ExternalLink, ChevronDown, ChevronUp, History } from 'lucide-react';
import rawBriefData from '../data/overnightBrief.json';
import { renderHighlightedText } from '../utils/highlightText';

export default function OvernightBriefCard() {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [showSources, setShowSources] = useState(false);

  const briefList = Array.isArray(rawBriefData) ? rawBriefData : [rawBriefData];
  const briefData = briefList[selectedIdx];
  if (!briefData || !briefData.articleSections) return null;

  const { updatedAt, readingTime, headline, marketMetrics, rawHeadlines, articleSections } = briefData;
  const metricList = Object.values(marketMetrics || {});

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
      <div className="bg-slate-950 border-b border-slate-800 px-4 py-2.5 overflow-x-auto">
        <div className="flex items-center justify-between gap-6 min-w-max">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-400">
            <Globe className="w-3.5 h-3.5" />
            <span>PHIÊN ĐÊM QUỐC TẾ:</span>
          </div>
          <div className="flex items-center gap-5">
            {metricList.map((item, idx) => {
              const isUp = item.pctChange >= 0;
              return (
                <div key={idx} className="flex items-center gap-1.5 text-xs">
                  <span className="text-slate-400">{item.name}:</span>
                  <span className="font-mono font-semibold text-slate-100">{item.price}</span>
                  <span className={`inline-flex items-center font-mono text-[11px] px-1.5 py-0.5 rounded ${isUp ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
                    {isUp ? <TrendingUp className="w-3 h-3 mr-0.5" /> : <TrendingDown className="w-3 h-3 mr-0.5" />}
                    {isUp ? `+${item.pctChange}%` : `${item.pctChange}%`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 rounded-full">
              <Moon className="w-3 h-3" /> OVERNIGHT BRIEF
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-slate-400">
              <Clock className="w-3.5 h-3.5" /> {readingTime}
            </span>
            <span className="text-xs text-slate-500">• {updatedAt}</span>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            <History className="w-3.5 h-3.5 text-slate-500 shrink-0 mr-1" />
            {briefList.slice(0, 5).map((item, idx) => {
              const label = item.date || (item.updatedAt ? item.updatedAt.slice(0, 10) : `Bài ${idx + 1}`);
              return (
                <button
                  key={idx}
                  onClick={() => setSelectedIdx(idx)}
                  className={`px-2.5 py-1 text-xs font-mono rounded-lg border transition ${
                    selectedIdx === idx
                      ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-300 font-semibold'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <h2 className="text-lg sm:text-xl font-bold text-white mb-5">{headline}</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
          <div className="bg-slate-950/60 border border-slate-800 p-4 rounded-lg">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-400 mb-2">1. Nhịp Đập Phố Wall</h3>
            <p className="text-sm text-slate-300 leading-relaxed">{renderHighlightedText(articleSections.globalPulse)}</p>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 p-4 rounded-lg">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400 mb-2">2. Tác Động VN-Index</h3>
            <p className="text-sm text-slate-300 leading-relaxed">{renderHighlightedText(articleSections.vietnamImpact)}</p>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 p-4 rounded-lg">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400 mb-2 flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5" /> 3. Đối Chiếu Mô Hình Tháng
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">{renderHighlightedText(articleSections.quantModelCheck)}</p>
          </div>
        </div>

        <div className="bg-gradient-to-r from-indigo-950/50 to-slate-900 border-l-4 border-indigo-500 p-4 rounded-r-lg">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-300 mb-1">
            <Compass className="w-4 h-4 text-indigo-400" />
            <span>Kịch Bản Hành Động Phiên Sáng (Analyst Takeaway)</span>
          </div>
          <p className="text-sm text-slate-100 leading-relaxed">
            {renderHighlightedText(articleSections.analystActionPlan.replace('[CHỜ DUYỆT]', '').trim())}
          </p>
        </div>

        {rawHeadlines && rawHeadlines.length > 0 && (
          <div className="mt-4 pt-3 border-t border-slate-800">
            <button onClick={() => setShowSources(!showSources)} className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200">
              <span>Xem {rawHeadlines.length} tin tức quốc tế đầu vào</span>
              {showSources ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            {showSources && (
              <ul className="mt-3 space-y-2">
                {rawHeadlines.map((n, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 text-xs bg-slate-950/50 p-2.5 rounded border border-slate-800">
                    <span className="text-slate-300"><strong className="text-slate-400 mr-1.5">[{n.source}]</strong>{n.title}</span>
                    {n.url && <a href={n.url} target="_blank" rel="noreferrer" className="text-indigo-400 shrink-0 inline-flex items-center gap-0.5">Nguồn <ExternalLink className="w-3 h-3" /></a>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
