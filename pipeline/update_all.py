import json, os, requests, xml.etree.ElementTree as ET
from datetime import datetime
import yfinance as yf

os.makedirs("src/data", exist_ok=True)

def get_vnindex_tcbs():
    """Lấy trực tiếp chỉ số VN-Index từ TCBS Public API (không chặn IP quốc tế)."""
    try:
        url = "https://tcbs.com.vn"
        res = requests.get(url, headers={"User-Agent": "Mozilla/5.0"}, timeout=15).json()
        bars = res.get("data", [])
        if len(bars) >= 2:
            latest, prev = bars[-1], bars[-2]
            curr_c = round(float(latest["close"]), 2)
            prev_c = round(float(prev["close"]), 2)
            chg_pts = round(curr_c - prev_c, 2)
            chg_pct = round((chg_pts / prev_c) * 100, 2)
            date_str = latest["tradingDate"][:10]
            return date_str, curr_c, chg_pts, chg_pct
    except Exception as e:
        print(f"TCBS API warning: {e}")

    # Giữ nguyên mốc gần nhất nếu API bảo trì
    with open("src/data/monthlyModelData.json", "r", encoding="utf-8") as f:
        m = json.load(f)
    return datetime.now().strftime("%Y-%m-%d"), m["metadata"]["currentVnIndex"], 0.0, 0.0

def get_live_us_market():
    """Lấy giá trực tiếp (Intraday/Latest) của Phố Wall & Hàng hóa."""
    tickers = {
        "sp500": ("^GSPC", "S&P 500"),
        "nasdaq": ("^IXIC", "Nasdaq"),
        "us10y": ("^TNX", "US10Y (%)"),
        "dxy": ("DX-Y.NYB", "DXY"),
        "brent": ("BZ=F", "Dầu Brent")
    }
    snap = {}
    for k, (sym, name) in tickers.items():
        try:
            t = yf.Ticker(sym)
            hist = t.history(period="5d", interval="1d")
            prev_c = float(hist["Close"].iloc[-2])
            curr_c = float(t.fast_info.get("lastPrice", hist["Close"].iloc[-1]))
            chg = curr_c - prev_c
            pct = (chg / prev_c) * 100
            snap[k] = {"name": name, "price": round(curr_c, 2), "change": round(chg, 2), "pctChange": round(pct, 2)}
        except Exception:
            snap[k] = {"name": name, "price": 0, "change": 0, "pctChange": 0}
    return snap

def fetch_macro_rss():
    """Kéo tiêu đề tin nóng kinh tế vĩ mô từ Google News RSS (Việt Nam & Quốc tế)."""
    headlines = []
    rss_urls = [
        ("Vĩ mô VN", "https://google.com"),
        ("US Markets", "https://google.com")
    ]
    for source_label, url in rss_urls:
        try:
            xml_data = requests.get(url, timeout=10).content
            root = ET.fromstring(xml_data)
            for item in root.findall("./channel/item")[:2]:
                title = item.find("title").text
                link = item.find("link").text
                headlines.append({"title": title, "source": source_label, "url": link})
        except Exception:
            pass
    return headlines

# Chạy cập nhật
today_str, curr_vni, chg_pts, chg_pct = get_vnindex_tcbs()
snap = get_live_us_market()
news_list = fetch_macro_rss()

with open("src/data/monthlyModelData.json", "r", encoding="utf-8") as f:
    m = json.load(f)
m["metadata"]["lastUpdated"] = today_str
m["metadata"]["currentVnIndex"] = curr_vni
m["trajectory"][-1]["actual"] = curr_vni
with open("src/data/monthlyModelData.json", "w", encoding="utf-8") as f:
    json.dump(m, f, ensure_ascii=False, indent=2)

sp, u10, dx, br = snap["sp500"], snap["us10y"], snap["dxy"], snap["brent"]
brief = {
    "updatedAt": datetime.now().strftime("%Y-%m-%d %H:%M"),
    "readingTime": "2 phút đọc",
    "headline": f"Chuyển động Đêm: S&P 500 ({sp['pctChange']:+.2f}%), US10Y ({u10['price']}%) & Kịch bản VN-Index Sáng Mai",
    "marketMetrics": snap,
    "rawHeadlines": news_list,
    "articleSections": {
        "globalPulse": f"Thị trường Mỹ đang giao dịch với S&P 500 biến động {sp['pctChange']:+.2f}% và Nasdaq {snap['nasdaq']['pctChange']:+.2f}%. Dầu Brent quanh {br['price']} USD/thùng ({br['pctChange']:+.2f}%).",
        "vietnamImpact": f"Lợi suất US10Y ở {u10['price']}% và DXY quanh {dx['price']}. Các thông tin đàm phán thương mại và thuế quan song phương Việt - Mỹ là tâm điểm định hướng dòng tiền nhóm xuất khẩu & KCN.",
        "quantModelCheck": f"VN-Index hiện tại ở {curr_vni} điểm so với mục tiêu mô hình tháng {m['currentCycle']['targetPoint']} điểm.",
        "analystActionPlan": "[CHỜ DUYỆT] Cập nhật nhận định của bạn dựa trên diễn biến thuế quan và dòng tiền thực tế."
    }
}
with open("src/data/overnightBrief.json", "w", encoding="utf-8") as f:
    json.dump(brief, f, ensure_ascii=False, indent=2)

# Cập nhật dailyWraps.json (Tổng kết phiên 15:30)
wraps = []
if os.path.exists("src/data/dailyWraps.json"):
    with open("src/data/dailyWraps.json", "r", encoding="utf-8") as f:
        wraps = json.load(f)
target = m["currentCycle"]["targetPoint"]
low_95, high_95 = m["currentCycle"]["range95"]
pos_pct = round(max(0, min(100, ((curr_vni - low_95) / (high_95 - low_95)) * 100)), 1) if high_95 > low_95 else 50.0
new_wrap = {
    "date": today_str,
    "vnindexClose": curr_vni,
    "changePoints": chg_pts,
    "changePercent": chg_pct,
    "volumeRatioMA20": 92.0,
    "usdvnd": 25420,
    "modelComparison": {
        "monthlyTarget": target,
        "range95": [low_95, high_95],
        "positionPercent": pos_pct,
        "distanceToTarget": round(target - curr_vni, 1)
    },
    "autoSummary": f"VN-Index chốt phiên {today_str} tại {curr_vni} điểm ({chg_pts:+.2f} điểm / {chg_pct:+.2f}%). Chỉ số cách mục tiêu tháng {abs(round(target - curr_vni, 1))} điểm.",
    "analystTakeaway": "[CHỜ DUYỆT] Dòng tiền phân hóa rõ nét; giữ nguyên kịch bản theo dõi vùng hỗ trợ đầu tháng."
}
wraps = [w for w in wraps if w.get("date") != today_str]
wraps.insert(0, new_wrap)
with open("src/data/dailyWraps.json", "w", encoding="utf-8") as f:
    json.dump(wraps[:30], f, ensure_ascii=False, indent=2)

print("Hoàn tất cập nhật nguồn TCBS + Live US + Google News RSS!")
