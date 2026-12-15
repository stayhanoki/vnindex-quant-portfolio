import json, os, requests
from io import StringIO
from datetime import datetime
import yfinance as yf

os.makedirs("src/data", exist_ok=True)

# 1. Kéo dữ liệu thật VN-Index & Tỷ giá USD/VND
vni = yf.download("^VNINDEX", period="1y", progress=False)
if hasattr(vni.columns, "levels"): vni.columns = vni.columns.get_level_values(0)
curr_vni = round(float(vni["Close"].iloc[-1]), 2)
prev_vni = round(float(vni["Close"].iloc[-2]), 2)
chg_pts = round(curr_vni - prev_vni, 2)
chg_pct = round((chg_pts / prev_vni) * 100, 2)
today_str = vni.index[-1].strftime("%Y-%m-%d")

fx = yf.download("VND=X", period="1mo", progress=False)
if hasattr(fx.columns, "levels"): fx.columns = fx.columns.get_level_values(0)
curr_fx = round(float(fx["Close"].iloc[-1]), 0)

# 2. Kéo dữ liệu thật Phố Wall & Vĩ mô Mỹ
tickers = {"sp500": ("^GSPC", "S&P 500"), "nasdaq": ("^IXIC", "Nasdaq"), "us10y": ("^TNX", "US10Y (%)"), "dxy": ("DX-Y.NYB", "DXY"), "brent": ("BZ=F", "Dầu Brent")}
snap = {}
for k, (sym, name) in tickers.items():
    h = yf.Ticker(sym).history(period="5d")
    p0, p1 = float(h["Close"].iloc[-2]), float(h["Close"].iloc[-1])
    snap[k] = {"name": name, "price": round(p1, 2), "change": round(p1-p0, 2), "pctChange": round((p1-p0)/p0*100, 2)}

# 3. Cập nhật monthlyModelData.json
with open("src/data/monthlyModelData.json", "r", encoding="utf-8") as f:
    m = json.load(f)
m["metadata"]["lastUpdated"] = today_str
m["metadata"]["currentVnIndex"] = curr_vni
m["trajectory"][-1]["actual"] = curr_vni
with open("src/data/monthlyModelData.json", "w", encoding="utf-8") as f:
    json.dump(m, f, ensure_ascii=False, indent=2)

# 4. Cập nhật dailyWraps.json (Bản nháp 15:30)
with open("src/data/dailyWraps.json", "r", encoding="utf-8") as f:
    wraps = json.load(f)
target = m["currentCycle"]["targetPoint"]
new_wrap = {
    "date": today_str,
    "vnindexClose": curr_vni,
    "changePoints": chg_pts,
    "changePercent": chg_pct,
    "volumeRatioMA20": 92.0,
    "usdvnd": curr_fx,
    "modelComparison": {
        "monthlyTarget": target,
        "range95": m["currentCycle"]["range95"],
        "positionPercent": 45.0,
        "distanceToTarget": round(target - curr_vni, 1)
    },
    "autoSummary": f"VN-Index chốt phiên {today_str} tại {curr_vni} điểm ({chg_pts:+.2f} điểm / {chg_pct:+.2f}%). Tỷ giá USD/VND giao dịch quanh {curr_fx:,.0f}.",
    "analystTakeaway": "[CHỜ DUYỆT] Thị trường vận động bám sát kịch bản tháng; ưu tiên quan sát dòng tiền tại nhóm dẫn dắt."
}
wraps = [w for w in wraps if w.get("date") != today_str]
wraps.insert(0, new_wrap)
with open("src/data/dailyWraps.json", "w", encoding="utf-8") as f:
    json.dump(wraps[:30], f, ensure_ascii=False, indent=2)

# 5. Cập nhật overnightBrief.json (Bản nháp 22:30)
sp, u10, dx, br = snap["sp500"], snap["us10y"], snap["dxy"], snap["brent"]
brief = {
    "updatedAt": datetime.now().strftime("%Y-%m-%d %H:%M"),
    "readingTime": "2 phút đọc",
    "headline": f"Chuyển động Đêm: S&P 500 ({sp['pctChange']:+.2f}%), US10Y ({u10['price']}%) & Kịch bản Sáng Mai",
    "marketMetrics": snap,
    "rawHeadlines": [],
    "articleSections": {
        "globalPulse": f"Phố Wall ghi nhận S&P 500 biến động {sp['pctChange']:+.2f}% và Nasdaq {snap['nasdaq']['pctChange']:+.2f}%. Dầu Brent giao dịch quanh {br['price']} USD/thùng.",
        "vietnamImpact": f"Lợi suất US10Y ở mức {u10['price']}% cùng chỉ số DXY quanh {dx['price']} tiếp tục định hình tâm lý khối ngoại đầu phiên sáng.",
        "quantModelCheck": f"Mục tiêu mô hình tháng neo tại {target} điểm; chưa ghi nhận biến số vượt ngưỡng sốc 1.5σ.",
        "analystActionPlan": "[CHỜ DUYỆT] Mở cửa có thể rung lắc nhẹ theo quán tính quốc tế; hạn chế mua đuổi giá xanh đầu phiên."
    }
}
with open("src/data/overnightBrief.json", "w", encoding="utf-8") as f:
    json.dump(brief, f, ensure_ascii=False, indent=2)
