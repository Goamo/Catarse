// Local visual sketch analyser (AI-like prototype; not a trained neural network).
// It extracts stroke shape descriptors, groups spatially related strokes and
// scores face-like compositions. All analysis stays in the browser.
const point2 = p => Array.isArray(p) ? [Number(p[0]), Number(p[1])] : [Number(p?.x), Number(p?.y)];

function describeStroke(object) {
  const raw = object?.userData?.stroke?.points;
  if (!Array.isArray(raw) || raw.length < 2) return null;
  const points = raw.map(point2).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
  if (points.length < 2) return null;
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const width = Math.max(maxX - minX, 0.001), height = Math.max(maxY - minY, 0.001);
  let pathLength = 0;
  for (let i = 1; i < points.length; i++) pathLength += Math.hypot(points[i][0] - points[i-1][0], points[i][1] - points[i-1][1]);
  const endpointGap = Math.hypot(points[0][0] - points.at(-1)[0], points[0][1] - points.at(-1)[1]);
  return {
    object, points, minX, maxX, minY, maxY, width, height,
    cx: (minX + maxX) / 2, cy: (minY + maxY) / 2,
    aspect: Math.max(width, height) / Math.max(Math.min(width, height), 0.001),
    pathLength, closure: pathLength > 0 ? endpointGap / pathLength : 1,
    compact: Math.max(width, height) / Math.max(pathLength, 0.001)
  };
}
const boxGap = (a, b) => Math.hypot(Math.max(0, a.minX - b.maxX, b.minX - a.maxX), Math.max(0, a.minY - b.maxY, b.minY - a.maxY));
const median = values => { const s = [...values].sort((a,b)=>a-b); return s[Math.floor(s.length/2)] || 1; };

function clusterStrokes(entries) {
  if (entries.length < 3) return [];
  // Use the short dimension: long smiles must not inflate the grouping radius.
  // Estimate scale from each stroke's nearest neighbour rather than the whole
  // scene. This keeps two drawings on one layer from merging just because the
  // canvas is large, while still allowing the separated eyes and mouth to join.
  const nearestGaps = entries.map((entry, i) => Math.min(...entries.filter((_, j) => j !== i).map(other => boxGap(entry, other)))).filter(Number.isFinite);
  const typicalStrokeSize = median(entries.map(e => Math.max(e.width, e.height)));
  const localSpacing = median(nearestGaps);
  const threshold = Math.max(0.055, localSpacing * 2.5, typicalStrokeSize * 1.5);
  const parent = entries.map((_, i) => i);
  const find = i => parent[i] === i ? i : (parent[i] = find(parent[i]));
  const join = (a,b) => { a=find(a); b=find(b); if (a!==b) parent[b]=a; };
  for (let i=0;i<entries.length;i++) for (let j=i+1;j<entries.length;j++) if (boxGap(entries[i], entries[j]) <= threshold) join(i,j);
  const groups = new Map();
  entries.forEach((entry,i)=>{ const root=find(i); if(!groups.has(root)) groups.set(root,[]); groups.get(root).push(entry); });
  return [...groups.values()];
}

function scoreFaceComposition(cluster) {
  if (cluster.length < 3) return null;
  const minX=Math.min(...cluster.map(e=>e.minX)), maxX=Math.max(...cluster.map(e=>e.maxX));
  const minY=Math.min(...cluster.map(e=>e.minY)), maxY=Math.max(...cluster.map(e=>e.maxY));
  const width=maxX-minX, height=maxY-minY;
  if (width < 0.001 || height < 0.001) return null;
  const normalized=cluster.map(e=>({...e,nx:(e.cx-minX)/width,ny:(e.cy-minY)/height}));
  const compact = normalized.filter(e=>e.aspect < 3.2 && e.compact > 0.035);
  const elongated = normalized.filter(e=>e.aspect > 2.0 || e.width > width*0.28);
  let best = null;
  // Test both vertical orientations; drawing coordinate systems may be inverted.
  for (const flip of [false,true]) {
    const y = e => flip ? 1-e.ny : e.ny;
    const upper=compact.filter(e=>y(e)<0.62);
    const lower=elongated.filter(e=>y(e)>0.42);
    let pair=null, pairScore=0;
    for(let i=0;i<upper.length;i++) for(let j=i+1;j<upper.length;j++) {
      const a=upper[i], b=upper[j];
      const separation=Math.abs(a.nx-b.nx);
      const vertical=Math.abs(y(a)-y(b));
      const s=(separation>=0.18 && vertical<0.34) ? Math.min(1,separation*1.7)*(1-Math.min(1,vertical)) : 0;
      if(s>pairScore){pairScore=s;pair=[a,b];}
    }
    if(!pair || !lower.length) continue;
    const mouth=lower.sort((a,b)=>b.width-a.width)[0];
    const mouthWidth=mouth.width/width;
    const mouthCenterDistance=Math.abs(mouth.nx-(pair[0].nx+pair[1].nx)/2);
    const eyeLine=(y(pair[0])+y(pair[1]))/2;
    const mouthBelow=y(mouth)-eyeLine;
    const mouthScore=Math.max(0,Math.min(1,(mouthWidth-0.12)/0.42));
    const alignment=Math.max(0,1-mouthCenterDistance*2.2);
    const verticalScore=Math.max(0,Math.min(1,mouthBelow*2.0));
    const score=0.38*pairScore+0.27*mouthScore+0.2*alignment+0.15*verticalScore;
    if(!best || score>best.score) best={score, pair, mouth};
  }
  if(!best || best.score<0.34) return null;
  // Return only the strokes that support this hypothesis, not every stroke
  // in the spatial cluster. This prevents unrelated marks being selected.
  const matched = [...new Set([...best.pair, best.mouth])];
  return {objects:matched.map(e=>e.object),bounds:{minX:Math.min(...matched.map(e=>e.minX)),maxX:Math.max(...matched.map(e=>e.maxX)),minY:Math.min(...matched.map(e=>e.minY)),maxY:Math.max(...matched.map(e=>e.maxY))},confidence:Math.min(0.94,Math.max(0.35,best.score)),features:{strokeCount:matched.length,clusterStrokeCount:cluster.length,eyeCandidates:2,mouthCandidate:true}};
}

export function analyseVisualSketches(objects) {
  const entries=objects.map(describeStroke).filter(Boolean);
  return clusterStrokes(entries).map(scoreFaceComposition).filter(Boolean).sort((a,b)=>b.confidence-a.confidence);
}
// Backward-compatible name used by the Outliner search.
export const detectFaceLikeSketches = analyseVisualSketches;
