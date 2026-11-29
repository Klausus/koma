export { validatePackage } from './validate.ts';
export { fixPackage, type Change, type FixOutcome } from './fix.ts';
export { writeFixes } from './write.ts';
export { jsonSpans, applyEdits, type Span, type Spans, type Edit } from './jsonspans.ts';
export { openPath, openDirectory, openCbz, openCbzBytes, type OpenOptions } from './sources.ts';
export { canonicalCase, canonicalLang, suspiciousLang } from './lang.ts';
export { comparisonForm, fallbackChain, selectTranslation, type Candidate } from './select.ts';
export { bbox, extent, maxDecimals, selfIntersects, stripLayout, stripY, type Shape, type Point } from './geometry.ts';
export type { Issue, Level, Package, Result } from './types.ts';
