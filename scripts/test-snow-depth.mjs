import assert from 'node:assert/strict'
import { getSnowDepthSeries, getSnowDepthDisplay, getJapanDate } from '../src/utils/resortDetail.ts'

const forecast = [
  { date: '1/1(五)' },
  { date: '1/2(六)', snowfallCm: 21 },
  { date: '1/3(日)', snowfallCm: 2 },
  { date: '1/4(一)', snowfallCm: 9 },
  { date: '1/5(二)' },
  { date: '1/6(三)', snowfallCm: 12 },
]
const series = getSnowDepthSeries({ snowDepth: '100 cm', updatedAt: '2027/01/01 18:00:00', forecast })
assert.deepEqual(series.estimates, { '2027-01-02': 120, '2027-01-03': 120, '2027-01-04': 130 })
assert.equal(getSnowDepthDisplay(series, '2027-01-01').value, '100')
assert.equal(getSnowDepthDisplay(series, '2027-01-03').estimated, true)
assert.equal(getSnowDepthDisplay(series, '2027-01-06').estimated, false)
assert.equal(getSnowDepthDisplay(series, '2027-01-06').value, '100')
const goryu = getSnowDepthSeries({
  snowDepth: '130 cm', updatedAt: '2027/01/01 18:00:00',
  forecast: [{date:'1/1',snowfallCm:13},{date:'1/2',snowfallCm:35},{date:'1/3',snowfallCm:20}],
})
assert.equal(getSnowDepthDisplay(goryu, '2027-01-01').value, '130')
assert.equal(getSnowDepthDisplay(goryu, '2027-01-02').value, '175')
assert.equal(getSnowDepthDisplay(goryu, '2027-01-03').value, '195')
assert.equal(getSnowDepthSeries({ snowDepth: 'to be filled', forecast }), undefined)
assert.equal(getSnowDepthSeries({ snowDepth: '0 cm', forecast }).measured, '0')
assert.equal(getSnowDepthSeries({ snowDepth: '0 cm', updatedAt: '2027/01/01', forecast }).estimates['2027-01-02'], 20)
const reset = getSnowDepthSeries({ snowDepth: '85 cm', updatedAt: '2027/01/04', forecast })
assert.equal(getSnowDepthDisplay(reset, '2027-01-04').value, '85')
const year = getSnowDepthSeries({ snowDepth: '105 cm', updatedAt: '2026/12/31', forecast: [{date:'1/1',snowfallCm:0},{date:'1/2',snowfallCm:4.5},{date:'1/3',snowfallCm:0.5}] })
assert.deepEqual(year.estimates, {'2027-01-01':105,'2027-01-02':105,'2027-01-03':110})
assert.equal(getJapanDate(new Date('2027-01-01T15:00:00Z')), '2027-01-02')
console.log('Snow depth tests passed')
