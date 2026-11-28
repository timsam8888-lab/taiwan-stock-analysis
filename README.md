# taiwan-stock-analysis
技術分析(台股)

輸入台股代碼，從 Yahoo Finance 取得最近六個月的日線行情，繪製日 K 線、成交量、5 日均線（藍色）和 20 日均線（橘色）。均線使用未還原的收盤價，按交易日計算。

## 在電腦上執行

安裝 Python 3 後，在 GitHub 按 **Code → Download ZIP**，解壓縮並在該資料夾開啟終端機。依序執行：

```bash
python -m pip install -r requirements.txt
python stock_chart.py
```

如果系統使用 `python3` 指令，請將上面兩行的 `python` 換成 `python3`。

看到提示後，輸入上市代碼（如 `2330` 或 `0050`）。查上櫃股票請加上 `.TWO`（如 `6488.TWO`）。按 Enter 後會開啟圖表。

## 在 Google Colab 執行

從 GitHub 下載 `stock_chart.py`，上傳到 Colab 左側的「檔案」面板。在程式碼區塊依序執行：

```python
%pip -q install yfinance mplfinance six
%run /content/stock_chart.py
```
