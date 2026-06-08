import { describe, expect, it } from 'vitest'
import {
  buildOutputName,
  getWatermarkPatch,
  getExportDimensions,
} from '../src/pdfWatermark.js'

describe('pdf watermark helpers', () => {
  it('builds a non-destructive output filename', () => {
    expect(buildOutputName('思想汇报.pdf')).toBe('思想汇报-去水印.pdf')
    expect(buildOutputName('scan.final.PDF')).toBe('scan.final-去水印.pdf')
  })

  it('targets the lower-right CamScanner watermark area', () => {
    const patch = getWatermarkPatch(1239, 1754)

    expect(patch.x).toBeGreaterThan(900)
    expect(patch.y).toBeGreaterThan(1600)
    expect(patch.width).toBeGreaterThan(250)
    expect(patch.height).toBeGreaterThan(90)
  })

  it('keeps exported page dimensions proportional', () => {
    expect(getExportDimensions(3442, 4873)).toEqual({
      orientation: 'portrait',
      width: 3442,
      height: 4873,
    })
    expect(getExportDimensions(2000, 1200)).toEqual({
      orientation: 'landscape',
      width: 2000,
      height: 1200,
    })
  })
})
