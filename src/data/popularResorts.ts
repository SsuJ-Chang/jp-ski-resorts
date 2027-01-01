export type PopularResortEntry = {
  id: string
  data: string
  previousRank: number | null
}

export const popularResorts = {
  // 控制排行榜是否顯示 data 數值欄位；資料仍保留供排序與驗證使用。
  showData: true,
  version: '2027-01-01-001',
  period: '2026/12/12 - 2027/01/01',
  updatedAt: '2027-01-01',
  title: '熱門雪場排行',
  description: '依據本站近 30 天瀏覽人次整理統計。',
  resorts: [
    { id: 'furano', data: '11.45', previousRank: 2 },
    { id: 'kagura', data: '10.31', previousRank: 1 },
    { id: 'naeba', data: '8.78', previousRank: null },
    { id: 'gala-yuzawa', data: '7.63', previousRank: 4 },
    { id: 'hakuba-goryu', data: '7.25', previousRank: 3 },
    { id: 'ishiuchi-maruyama', data: '6.49', previousRank: 7 },
    { id: 'sapporo-teine', data: '6.49', previousRank: 10 },
    { id: 'tsugaike-kogen', data: '6.11', previousRank: 6 },
    { id: 'kamui-ski-links', data: '4.96', previousRank: null },
    { id: 'appi-kogen', data: '4.58', previousRank: null },
  ] satisfies PopularResortEntry[],
} as const

export const isPopularResortsEnabled = popularResorts.resorts.length >= 5
