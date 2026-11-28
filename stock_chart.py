import re

import mplfinance as mpf
import yfinance as yf


def main():
    symbol = input("請輸入台股代碼（例如 2330 或 6488.TWO）：").strip().upper()
    if not re.fullmatch(r"[0-9]{4,6}[A-Z]?(?:\.TW|\.TWO)?", symbol):
        raise SystemExit("請輸入有效的台股代碼，例如 2330、0050 或 6488.TWO。")
    if "." not in symbol:
        symbol += ".TW"

    try:
        prices = yf.Ticker(symbol).history(
            period="6mo", interval="1d", auto_adjust=False, raise_errors=True
        )
    except Exception as error:
        raise SystemExit(f"無法取得 {symbol} 的行情，請確認代碼與網路後重試。\n{error}") from error

    prices = prices.dropna(subset=["Open", "High", "Low", "Close", "Volume"])
    if len(prices) < 20:
        raise SystemExit(f"{symbol} 的有效交易資料不足 20 筆，無法繪製 20 日均線。")

    colors = mpf.make_marketcolors(up="red", down="green", inherit=True)
    style = mpf.make_mpf_style(marketcolors=colors, mavcolors=["#2563EB", "#F59E0B"])
    mpf.plot(
        prices,
        type="candle",
        volume=True,
        mav=(5, 20),
        style=style,
        title=f"{symbol} | Blue: MA5 | Orange: MA20",
        figsize=(12, 7),
    )


if __name__ == "__main__":
    main()
