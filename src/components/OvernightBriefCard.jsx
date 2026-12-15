import React, { useState } from 'react';
import { Moon, Clock, Globe, TrendingUp, TrendingDown, ExternalLink, ChevronDown, ChevronUp, History } from 'lucide-react';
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

  const toBullets = (paragraph) => {
    if (!paragraph) return [];
    return paragraph.split(/(?<=\.)\s+/).map((s) => s.trim()).filter((s) => s.length > 0);
  };

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg font-sans antialiased">
      <div className="bg-slate-950 border-b border-slate-800 px-5 py-2.5 overflow-x-auto">
        <div className="flex items-center justify-between gap-6 min-w-max">
          <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-rose-400 uppercase">
            <Globe className="w-3.5 h-3.5" />
            <span>Global Market Indicators</span>
          </div>
          <div className="flex items-center gap-6">
            {metricList.map((item, idx) => {
              const isUp = item.pctChange >= 0;
              return (
                <div key={idx} className="flex items-center gap-1.5 text-xs">
                  <span className="text-slate-400 font-medium">{item.name}:</span>
                  <span className="font-bold text-white">{item.price}</span>
                  <span className={`inline-flex items-center font-semibold text-[11px] ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {isUp ? <TrendingUp className="w-3 h-3 mr-0.5" /> : <TrendingDown className="w-3 h-3 mr-0.5" />}
                    {isUp ? `+${item.pctChange}%` : `${item.pctChange}%`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="font-bold tracking-wider uppercase text-rose-500 flex items-center gap-1">
              <Moon className="w-3.5 h-3.5" /> Overnight Research Note
            </span>
            <span className="text-slate-600">|</span>
            <span className="text-slate-400 inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> {readingTime}
            </span>
            <span className="text-slate-600">|</span>
            <span className="text-slate-400 italic">Dated {updatedAt}</span>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            <History className="w-3.5 h-3.5 text-slate-500 shrink-0 mr-1" />
            {briefList.slice(0, 5).map((item, idx) => {
              const label = item.date || (item.updatedAt ? item.updatedAt.slice(0, 10) : `Bài ${idx + 1}`);
              return (
                <button
                  key={idx}
                  onClick={() => setSelectedIdx(idx)}
                  className={`px-2.5 py-1 text-xs rounded border transition ${
                    selectedIdx === idx
                      ? 'bg-rose-500/15 border-rose-500/40 text-rose-300 font-bold'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <h2 className="text-lg sm:text-xl font-bold text-white leading-snug mb-6 border-b border-slate-800 pb-4">
          {headline}
        </h2>

        <div className="space-y-6 text-[14.5px] leading-relaxed text-slate-200">
          <div>
            <h3 className="text-sm font-bold text-rose-500 uppercase tracking-wide mb-2">
              Headline Indicators & Global Pulse
            </h3>
            <p className="text-sm font-bold text-white mb-1.5">
              US Markets & Commodities: <span className="italic underline decoration-slate-400 underline-offset-4">Mixed / Tariff-Driven</span>
            </p>
            <ul className="space-y-1.5 pl-4">
              {toBullets(articleSections.globalPulse).map((bullet, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="text-slate-500 select-none">•</span>
                  <span>{renderHighlightedText(bullet)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-rose-500 uppercase tracking-wide mb-2">
              Key Sector & Vietnam Market Impact
            </h3>
            <p className="text-sm font-bold text-white mb-1.5">
              Export & Industrial Parks: <span className="italic underline decoration-slate-400 underline-offset-4">Strong Catalyst (Re-rating)</span>
            </p>
            <ul className="space-y-1.5 pl-4">
              {toBullets(articleSections.vietnamImpact).map((bullet, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="text-slate-500 select-none">•</span>
                  <span>{renderHighlightedText(bullet)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-rose-500 uppercase tracking-wide mb-2">
              Observations & Quant Model Alignment
            </h3>
            <ul className="space-y-1.5 pl-4">
              {toBullets(articleSections.quantModelCheck).map((bullet, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="text-slate-500 select-none">•</span>
                  <span>{renderHighlightedText(bullet)}</span>
                </li>
              ))}
              {toBullets(articleSections.analystActionPlan.replace('[CHỜ DUYỆT]', '').trim()).map((bullet, idx) => (
                <li key={`act-${idx}`} className="flex items-start gap-2.5">
                  <span className="text-slate-500 select-none">•</span>
                  <span>{renderHighlightedText(bullet)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {rawHeadlines && rawHeadlines.length > 0 && (
          <div className="mt-6 pt-3 border-t border-slate-800/80">
            <button onClick={() => setShowSources(!showSources)} className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200">
              <span>Data Sources & Reference Headlines ({rawHeadlines.length})</span>
              {showSources ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            {showSources && (
              <div className="mt-3 space-y-2">
                {rawHeadlines.map((n, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 text-xs bg-slate-950/50 p-2.5 rounded border border-slate-800">
                    <span className="text-slate-300"><strong className="text-slate-400 mr-1.5">[{n.source}]</strong>{n.title}</span>
                    {n.url && <a href={n.url} target="_blank" rel="noreferrer" className="text-rose-400 shrink-0 inline-flex items-center gap-0.5">Link <ExternalLink className="w-3 h-3" /></a>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
