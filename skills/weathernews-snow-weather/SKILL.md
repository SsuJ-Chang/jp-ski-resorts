---
name: weathernews-snow-weather
description: 使用者說「更新雪況天氣」或明確要求相同操作時，手動查閱各滑雪場的 Weathernews 雪況頁，更新積雪深度與七日預報；不適用於背景排程或定期爬取。
---

# Weathernews 雪況天氣

使用者說 `更新雪況天氣`，或明確要求使用 Weathernews 滑雪場頁面查詢、更新日本滑雪場的 `snowWeather` 區塊時，使用此專案內的 skill。

## 適用範圍

- 這是單次請求的手動流程，不是爬蟲、背景常駐程式、排程工作或執行階段 API。
- 僅要求查詢時不得修改檔案；只有使用者明確要求更新時，才可編輯 `snowWeather`。
- 預設只更新 `references/target-resorts.md` 中列出的滑雪場；其他滑雪場須由使用者指定。
- `references/target-resorts.md` 中的 Markdown 註解視為停用項目；被 `<!-- ... -->` 包住的滑雪場在取消註解前不得更新。
- 維持專案以靜態內容為主的範圍與既有滑雪場資料 schema。
- Weathernews URL 保留在 `snowWeather.url`；除供應商／來源欄位外，不要在面向使用者的備註中寫入供應商名稱。

## 瀏覽器查詢流程

Weathernews 頁面包含大量逐時預報和地圖 DOM，避免擷取整頁快照。

1. 開啟滑雪場 `snowWeather.url` 或 `links.weather` 中的 Weathernews URL，或使用使用者提供的 URL。目標清單中的項目若沒有 Weathernews URL，應跳過並回報，不要改用無關來源。
2. 針對 10 日預報分頁執行以下 DOM 查詢：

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
4. 只使用從執行當天日本時間（JST）起算、連續七個日曆日的預報；不要儲存 10 日預報中其餘的資料列。
5. 天氣圖片 URL 無法提供文字時，擷取可見七日預報表格的小範圍截圖。Weathernews 常以沒有無障礙標籤的圖示呈現天氣。
6. 記錄頁面顯示的雪季／營業狀態提示及滑雪場是否營業。非營業季頁面仍可能有天氣預報，但不代表提供即時雪面狀況。

## 查詢結果回報

使用者只要求查詢頁面內容時，回報：

- 目前積雪深度；無法取得時包含 `--- cm` 等頁面顯示值。
- 選取的七個日期各自的天氣判讀與最高／最低溫。
- 雪質欄位是否有值。
- 頁面的雪季／營業狀態提示。
- 天氣預報與滑雪場即時雪況之間的差別。

不要只依溫度推測天氣文字。無法有把握地辨識圖示時，應說明頁面有顯示圖示，但無法取得其文字標籤。

## 天氣圖示

- Weathernews 提供預報圖片，但滑雪場 schema 刻意只儲存 `weather` 文字，不儲存供應商圖片 URL。
- 來源圖片僅供查詢時判讀預報；更新天氣資料時，不要新增 `weatherIcon`、外部圖片 URL 或新的 schema 欄位。
- 若日後 UI 需要圖示，應根據儲存的天氣文字產生本地圖示，並提供無障礙文字標籤；資料檔案維持不綁定特定供應商。

## 更新滑雪場內容

編輯前先檢查目標資料並確認正確的 Weathernews URL。除非使用者有其他要求，否則只修改 `snowWeather` 區塊。

- `title`、`provider` 和該滑雪場專屬的 `url` 應與原有資料一致。
- 預報日期、天氣文字與溫度，應以 `src/content.config.ts` 接受的顯示用字串儲存。
- 只根據天氣資料填入 `snowDepth` 和七筆 `forecast`；不要加入逐時風速、逐時降水、雪質或其他 Weathernews 欄位。
- 成功更新 `snowWeather` 時，一律更新 `updatedAt`。使用使用者提出更新要求的台灣時間（Asia/Taipei），並沿用專案既有顯示格式；不要複製來源頁面的觀測或更新時間。同一批滑雪場使用相同的請求時間。
- 來源沒有目前積雪深度時，保留 `to be filled` 等明確的無資料值，不得編造數字。
- 來源沒有可用的 10 日預報資料列時，保留 `forecast: []`。
- 不要將過時的預設天氣內容當成目前資料複製。
- 備註應保持中立，並說明此區塊是靜態快照，並非即時資料。

內容更新後，依 `AGENTS.md` 執行 `npm run check`。僅查詢時，除非診斷需要，否則不必執行建置。

## 參考資料

- `skills/weathernews-snow-weather/references/target-resorts.md`：預設更新範圍；使用預設觸發語句前，先建立並維護此清單。
- `DATA_SCHEMA.md` 的 `snowWeather` 章節。
- `src/content.config.ts` 的 `snowWeatherSchema`。
- `skills/jp-ski-resort-data/SKILL.md`。
- `src/pages/resorts/[id].astro` 的雪況天氣顯示邏輯。
