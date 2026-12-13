export const HILLTOPADS_VAST_URL =
  'https://butterygrandmother.com/d/miF/z.d/G/NQvKZ/GRUd/seCmv9vufZ/UklhkxPETYct3YMKj/ME1GMhD-UUt/N/zkc/ybMGzgUUw/OuQb';

export interface VastMediaFile {
  url: string;
  type: string;
  width: number;
  height: number;
  bitrate: number;
  codec: string;
}

export interface VastTrackingMap {
  start: string[];
  firstQuartile: string[];
  midpoint: string[];
  thirdQuartile: string[];
  complete: string[];
  skip: string[];
  close: string[];
}

export interface ParsedVastAd {
  id: string;
  durationSec: number;
  skipOffsetSec: number | null;
  impressions: string[];
  errors: string[];
  tracking: VastTrackingMap;
  clickThroughUrl: string | null;
  mediaFiles: VastMediaFile[];
}

function emptyTrackingMap(): VastTrackingMap {
  return {
    start: [],
    firstQuartile: [],
    midpoint: [],
    thirdQuartile: [],
    complete: [],
    skip: [],
    close: [],
  };
}

function mergeTrackingMaps(a: VastTrackingMap, b: VastTrackingMap): VastTrackingMap {
  return {
    start: [...a.start, ...b.start],
    firstQuartile: [...a.firstQuartile, ...b.firstQuartile],
    midpoint: [...a.midpoint, ...b.midpoint],
    thirdQuartile: [...a.thirdQuartile, ...b.thirdQuartile],
    complete: [...a.complete, ...b.complete],
    skip: [...a.skip, ...b.skip],
    close: [...a.close, ...b.close],
  };
}

function parseTimeStringToSeconds(raw: string | null | undefined): number {
  if (!raw) return 0;
  const trimmed = raw.trim();
  const parts = trimmed.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  if (parts.length === 1) {
    return parts[0];
  }
  return 0;
}

function parseSkipOffset(raw: string | null | undefined, durationSec: number): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.endsWith('%')) {
    const pct = Number(trimmed.slice(0, -1));
    if (Number.isFinite(pct) && pct >= 0 && pct <= 100 && durationSec > 0) {
      return Math.round((durationSec * pct) / 100);
    }
    return null;
  }
  const sec = parseTimeStringToSeconds(trimmed);
  return Number.isFinite(sec) && sec >= 0 ? sec : null;
}

function getDirectChildrenByTag(parent: Element, tagName: string): Element[] {
  const result: Element[] = [];
  for (let i = 0; i < parent.children.length; i += 1) {
    const child = parent.children[i];
    if (child.tagName === tagName || child.localName === tagName) {
      result.push(child);
    }
  }
  return result;
}

function extractTextList(parent: Element, selectorTag: string): string[] {
  const nodes = parent.getElementsByTagName(selectorTag);
  const urls: string[] = [];
  for (let i = 0; i < nodes.length; i += 1) {
    const val = (nodes[i].textContent || '').trim();
    if (val && /^https?:\/\//i.test(val)) {
      urls.push(val);
    }
  }
  return urls;
}

function extractTrackingEvents(container: Element): VastTrackingMap {
  const map = emptyTrackingMap();
  const nodes = container.getElementsByTagName('Tracking');
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    const eventName = (node.getAttribute('event') || '').trim();
    const url = (node.textContent || '').trim();
    if (!url || !/^https?:\/\//i.test(url)) continue;
    if (eventName === 'start') map.start.push(url);
    else if (eventName === 'firstQuartile') map.firstQuartile.push(url);
    else if (eventName === 'midpoint') map.midpoint.push(url);
    else if (eventName === 'thirdQuartile') map.thirdQuartile.push(url);
    else if (eventName === 'complete') map.complete.push(url);
    else if (eventName === 'skip') map.skip.push(url);
    else if (eventName === 'close' || eventName === 'closeLinear') map.close.push(url);
  }
  return map;
}

function scoreMediaFile(mf: VastMediaFile, testVideo: HTMLVideoElement | null): number {
  const typeLower = mf.type.toLowerCase();
  let canPlayScore = 0;
  if (testVideo && typeof testVideo.canPlayType === 'function') {
    const res = testVideo.canPlayType(
      mf.codec ? `${mf.type}; codecs="${mf.codec}"` : mf.type
    );
    if (res === 'probably') canPlayScore = 300;
    else if (res === 'maybe') canPlayScore = 150;
    else if (typeLower === 'video/mp4') canPlayScore = 80;
    else return -1000;
  } else if (typeLower === 'video/mp4') {
    canPlayScore = 250;
  } else if (typeLower === 'video/webm') {
    canPlayScore = 120;
  } else {
    return -1000;
  }

  // Prefer MP4 for widest iOS Safari + Android Chrome compatibility
  const formatBonus = typeLower === 'video/mp4' ? 200 : typeLower === 'video/webm' ? 60 : 0;
  // Prefer crisp yet fast-loading 480p-720p progressive media
  const resScore = mf.height >= 360 && mf.height <= 720 ? 50 : 20;
  const bitrateScore = Math.min(40, Math.round(mf.bitrate / 25));
  return canPlayScore + formatBonus + resScore + bitrateScore;
}

function sortPlayableMediaFiles(files: VastMediaFile[]): VastMediaFile[] {
  const testVideo =
    typeof document !== 'undefined' ? document.createElement('video') : null;
  return [...files]
    .map((mf) => ({mf, score: scoreMediaFile(mf, testVideo)}))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.mf);
}

async function fetchVastDocument(url: string, signal?: AbortSignal): Promise<Document> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 10_000);
  const onParentAbort = () => controller.abort();
  signal?.addEventListener('abort', onParentAbort, {once: true});

  try {
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`VAST HTTP ${res.status}`);
    }
    const xmlText = await res.text();
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'text/xml');
    if (doc.getElementsByTagName('parsererror').length > 0) {
      throw new Error('Invalid VAST XML');
    }
    return doc;
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', onParentAbort);
  }
}

async function parseVastDocRecursive(
  doc: Document,
  depth = 0,
  signal?: AbortSignal
): Promise<ParsedVastAd[]> {
  if (depth > 3) return [];
  const root = doc.documentElement;
  if (!root) return [];

  const adNodes = getDirectChildrenByTag(root, 'Ad');
  const parsedAds: ParsedVastAd[] = [];

  for (const adNode of adNodes) {
    const adId = (adNode.getAttribute('id') || `ad-${parsedAds.length + 1}`).trim();
    const inlineEl = getDirectChildrenByTag(adNode, 'InLine')[0];
    const wrapperEl = getDirectChildrenByTag(adNode, 'Wrapper')[0];

    if (inlineEl) {
      const impressions = extractTextList(inlineEl, 'Impression');
      const errors = extractTextList(inlineEl, 'Error');
      const tracking = extractTrackingEvents(inlineEl);

      const linearNodes = inlineEl.getElementsByTagName('Linear');
      const linearEl = linearNodes.length > 0 ? linearNodes[0] : null;
      if (!linearEl) continue;

      const durationNode = linearEl.getElementsByTagName('Duration')[0];
      const durationSec = parseTimeStringToSeconds(durationNode?.textContent);
      const skipOffsetSec = parseSkipOffset(
        linearEl.getAttribute('skipoffset'),
        durationSec
      );

      const clickNodes = linearEl.getElementsByTagName('ClickThrough');
      const clickThroughRaw =
        clickNodes.length > 0 ? (clickNodes[0].textContent || '').trim() : '';
      const clickThroughUrl =
        clickThroughRaw && /^https?:\/\//i.test(clickThroughRaw)
          ? clickThroughRaw
          : null;

      const rawMediaFiles: VastMediaFile[] = [];
      const mediaNodes = linearEl.getElementsByTagName('MediaFile');
      for (let i = 0; i < mediaNodes.length; i += 1) {
        const mfNode = mediaNodes[i];
        const url = (mfNode.textContent || '').trim();
        const type = (mfNode.getAttribute('type') || '').trim().toLowerCase();
        if (!url || !/^https?:\/\//i.test(url)) continue;
        if (!type.startsWith('video/')) continue;

        rawMediaFiles.push({
          url,
          type,
          width: Number(mfNode.getAttribute('width') || 0) || 0,
          height: Number(mfNode.getAttribute('height') || 0) || 0,
          bitrate: Number(mfNode.getAttribute('bitrate') || 0) || 0,
          codec: (mfNode.getAttribute('codec') || '').trim(),
        });
      }

      const mediaFiles = sortPlayableMediaFiles(rawMediaFiles);
      if (mediaFiles.length === 0) continue;

      parsedAds.push({
        id: adId,
        durationSec,
        skipOffsetSec,
        impressions,
        errors,
        tracking,
        clickThroughUrl,
        mediaFiles,
      });
    } else if (wrapperEl) {
      const tagNodes = wrapperEl.getElementsByTagName('VASTAdTagURI');
      const tagUrl =
        tagNodes.length > 0 ? (tagNodes[0].textContent || '').trim() : '';
      if (!tagUrl || !/^https?:\/\//i.test(tagUrl)) continue;

      const wrapperImpressions = extractTextList(wrapperEl, 'Impression');
      const wrapperErrors = extractTextList(wrapperEl, 'Error');
      const wrapperTracking = extractTrackingEvents(wrapperEl);

      try {
        const innerDoc = await fetchVastDocument(tagUrl, signal);
        const innerAds = await parseVastDocRecursive(innerDoc, depth + 1, signal);
        for (const innerAd of innerAds) {
          parsedAds.push({
            ...innerAd,
            impressions: [...wrapperImpressions, ...innerAd.impressions],
            errors: [...wrapperErrors, ...innerAd.errors],
            tracking: mergeTrackingMaps(wrapperTracking, innerAd.tracking),
          });
        }
      } catch {
        // Continue to next Ad if wrapper fails
      }
    }
  }

  return parsedAds;
}

export async function loadHilltopVastAds(
  vastUrl: string = HILLTOPADS_VAST_URL,
  signal?: AbortSignal
): Promise<ParsedVastAd[]> {
  const doc = await fetchVastDocument(vastUrl, signal);
  return parseVastDocRecursive(doc, 0, signal);
}

export function fireVastUrls(urls: string[], errorCode?: number): void {
  if (!Array.isArray(urls) || urls.length === 0) return;
  for (const raw of urls) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const finalUrl =
      typeof errorCode === 'number'
        ? trimmed.replace(/\[ERRORCODE\]/gi, String(errorCode))
        : trimmed;
    try {
      void fetch(finalUrl, {
        method: 'GET',
        mode: 'no-cors',
        keepalive: true,
        credentials: 'omit',
      }).catch(() => {
        try {
          const img = new Image();
          img.src = finalUrl;
        } catch {
          // Ignore beacon errors
        }
      });
    } catch {
      try {
        const img = new Image();
        img.src = finalUrl;
      } catch {
        // Ignore beacon errors
      }
    }
  }
}
