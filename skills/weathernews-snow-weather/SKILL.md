---
name: weathernews-snow-weather
description: 使用者說「更新雪況天氣」或明確要求相同操作時，手動查閱雪場官網與可靠氣象來源，更新目前積雪與七日天氣、溫度及預測降雪量；不適用於背景排程或定期爬取。
---

# 雪況天氣與預測降雪量

使用者說 `更新雪況天氣`，或明確要求查詢、更新日本滑雪場的 `snowWeather` 區塊時，使用此專案內的 skill。可採 Weathernews、雪場官網或其他可靠的雪場專屬氣象來源，並不限定 Weathernews。

## 適用範圍

- 這是單次請求的手動流程，不是爬蟲、背景常駐程式、排程工作或執行階段 API。
- 僅要求查詢時不得修改檔案；只有使用者明確要求更新時，才可編輯 `snowWeather`。
- 預設只更新 `references/target-resorts.md` 中列出的滑雪場；其他滑雪場須由使用者指定。
- `references/target-resorts.md` 中的 Markdown 註解視為停用項目；被 `<!-- ... -->` 包住的滑雪場在取消註解前不得更新。
- 維持專案以靜態內容為主的範圍與既有滑雪場資料 schema。
- 優先採雪場官網、區域官方雪況或可信來源當日公布的積雪深度；七日預報可採 Weathernews、Japan-Ski.com 或其他能核對雪場、日期及預報位置的可靠來源。
- `snowWeather.url` 和 `provider` 必須對應實際採用的預報來源，不限定 Weathernews。積雪與預報使用不同來源時，在 `note` 中標明積雪測點、觀測時間／公布日期與來源（若有），並記錄預報海拔或位置；其他面向使用者的備註保持中立。

- 若主要來源沒有目前總積雪量，必須補查該雪場原本保留的 Weathernews 連結（優先使用 links.weather；如 snowWeather.url 仍為原雪場的 Weathernews 連結亦可）。可用區域列表中相同雪場詳細頁的連結核對數值；無數值才保留缺值，不用其他地點或預報推算。其他來源可繼續使用，不覆寫已核對的積雪量。

## 瀏覽器查詢流程

Weathernews 頁面包含大量逐時預報和地圖 DOM，避免擷取整頁快照。

1. 開啟滑雪場 `snowWeather.url`、`links.weather` 或使用者指定的來源。若缺少 Weathernews URL 或原來源不提供完整預報，可查找可靠的雪場專屬預報，確認名稱、位置、日期和海拔；不要為了填值使用無關地點或不明來源。
2. 如果使用 Weathernews，針對 10 日預報分頁執行以下 DOM 查詢；其他來源採同樣日期範圍，確認頁面的每日天氣、最高溫、最低溫與預測新雪量：

   ```js
   () => Array.from(document.querySelectorAll(
     '.switchContent__item[data-num="3"] .wTable__body .wTable__row'
   )).map((row) => ({
     date: row.querySelector('.day')?.innerText.trim(),
     high: row.querySelector('.txt-h')?.innerText.trim(),
     low: row.querySelector('.txt-l')?.innerText.trim(),
     weatherImage: row.querySelector('.weather img')?.src ?? '',
     snowImage: row.querySelector('.snowIcon')?.src ?? '',
   }))
   ```

3. 從頁面的 `現在の積雪` 區塊讀取目前積雪深度。`---`、空白、`N/A` 或當季無資料均視為無法取得，不得轉換成 `0 cm`。
4. 只使用從執行當天日本時間（JST）起算、連續七個日曆日的預報；不要儲存 10 日預報中其餘的資料列。查閱逐日預測新增降雪量（cm），若只有完整日各時段的降雪量，可加總同一天不重疊的時段；缺值、部分日、來源無明確數值或只有範圍時，省略 `snowfallCm`，不要估算。
5. 天氣圖片 URL 無法提供文字時，擷取可見七日預報表格的小範圍截圖。Weathernews 常以沒有無障礙標籤的圖示呈現天氣。
6. 記錄頁面顯示的雪季／營業狀態提示及滑雪場是否營業。非營業季頁面仍可能有天氣預報，但不代表提供即時雪面狀況。

## 查詢結果回報

使用者只要求查詢頁面內容時，回報：

- 目前積雪深度；無法取得時包含 `--- cm` 等頁面顯示值。
- 選取的七個日期各自的天氣判讀、最高／最低溫與預測降雪量（cm）；如無資料，標示 `—`，確定無降雪才標示 `0 cm`。
- 雪質欄位是否有值。
- 頁面的雪季／營業狀態提示。
- 天氣預報與滑雪場即時雪況之間的差別。

不要只依溫度推測天氣文字。無法有把握地辨識圖示時，應說明頁面有顯示圖示，但無法取得其文字標籤。

## 天氣圖示

- Weathernews 提供預報圖片，但滑雪場 schema 刻意只儲存 `weather` 文字，不儲存供應商圖片 URL。
- 來源圖片僅供查詢時判讀預報；更新天氣資料時，不要新增 `weatherIcon`、外部圖片 URL 或 schema 未支援的欄位。
- 若日後 UI 需要圖示，應根據儲存的天氣文字產生本地圖示，並提供無障礙文字標籤；資料檔案維持不綁定特定供應商。

## 更新滑雪場內容

編輯前先檢查目標資料並確認正確的雪場預報 URL。除非使用者有其他要求，否則只修改 `snowWeather` 區塊。

- 保留 `title`；`provider` 和 `url` 應對應本次實際採用的雪場專屬預報來源。
- 預報日期、天氣文字與溫度，應以 `src/content.config.ts` 接受的顯示用字串儲存。
- `snowWeather.forecast[].snowfallCm` 是選填數值，單位 cm，表示該日預測新增降雪量；資料明確為 0 時填 `0`，正值包含小數。來源未提供、只有無數值的微量／範圍、或預報不足完整日時省略欄位。不得把目前積雪 `snowDepth`、降雨量、區域平均或後續日期的值當成每日新雪量。
- 只根據可靠來源填入 `snowDepth` 和七筆 `forecast`（包括可取得的 `snowfallCm`）；不要加入逐時風速、逐時降水、雪質或其他未支援欄位。
- 成功更新 `snowWeather` 時，一律更新 `updatedAt`。使用使用者提出更新要求的台灣時間（Asia/Taipei），並沿用專案既有顯示格式；不要複製來源頁面的觀測或更新時間。同一批滑雪場使用相同的請求時間。
- 來源沒有目前積雪深度時，保留 `to be filled` 等明確的無資料值，不得編造數字。
- 來源沒有可用的七日預報時，先查其他可靠來源；仍無法取得時保留 `forecast: []`，不要捏造缺漏日期。
- 不要將過時的預設天氣內容當成目前資料複製。
- 備註應保持中立，並說明此區塊是靜態快照，並非即時資料。

內容更新後，依 `AGENTS.md` 執行 `npm run check`。僅查詢時，除非診斷需要，否則不必執行建置。

## 參考資料

- `skills/weathernews-snow-weather/references/target-resorts.md`：預設更新範圍；使用預設觸發語句前，先建立並維護此清單。
- `DATA_SCHEMA.md` 的 `snowWeather` 章節。
- `RESORT_ENTRY_EXAMPLE.md` 的七日預報與 `snowfallCm` 範例。
- `src/content.config.ts` 的 `snowWeatherSchema`。
- `skills/jp-ski-resort-data/SKILL.md`。
- `src/pages/resorts/[id].astro` 的雪況天氣顯示邏輯。
