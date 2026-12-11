export type PopularResortEntry = {
  id: string
  data: string
  previousRank: number | null
}

export const popularResorts = {
  // 控制排行榜是否顯示 data 數值欄位；資料仍保留供排序與驗證使用。
  showData: true,
  version: '2026-12-12-001',
  period: '2026/11/02 - 2026/12/11',
  updatedAt: '2026-12-12',
  title: '熱門雪場排行',
  description: '依據本站近 30 天瀏覽人次整理統計。',
  resorts: [
    { id: 'kagura', data: '10.08', previousRank: 1 },
    { id: 'furano', data: '7.35', previousRank: 2 },
    { id: 'hakuba-goryu', data: '7.14', previousRank: null },
    { id: 'gala-yuzawa', data: '6.72', previousRank: null },
    { id: 'hakuba-happo-one', data: '6.51', previousRank: 4 },
    { id: 'tsugaike-kogen', data: '6.51', previousRank: 5 },
    { id: 'ishiuchi-maruyama', data: '6.09', previousRank: 6 },
    { id: 'iwappara', data: '5.88', previousRank: 10 },
    { id: 'nozawa-onsen', data: '4.83', previousRank: 7 },
    { id: 'sapporo-teine', data: '4.62', previousRank: 3 },
  ] satisfies PopularResortEntry[],
} as const

export const isPopularResortsEnabled = popularResorts.resorts.length >= 5
