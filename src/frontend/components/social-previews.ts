import type { SocialApp, SocialPost } from '../../domain/social.js'

const previewHash = (value: string) => [...value].reduce((hash, letter) => (hash * 31 + letter.charCodeAt(0)) >>> 0, 7)

/** Deterministic local illustration. Never requests a photo or claims to depict a real actor. */
export function socialPortrait(name: string): string {
  const hash = previewHash(name), hue = hash % 360, turn = (hash >>> 4) % 180
  return `<svg viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg" focusable="false"><rect width="96" height="96" fill="hsl(${hue} 38% 25%)"/><g transform="rotate(${turn} 48 48)"><circle cx="28" cy="27" r="29" fill="hsl(${(hue + 40) % 360} 61% 71%)"/><path d="M22 96 57 10l50 86Z" fill="hsl(${(hue + 150) % 360} 54% 57%)"/><circle cx="75" cy="72" r="28" fill="hsl(${(hue + 280) % 360} 58% 81%)"/><path d="M-8 54h112" stroke="hsl(${hue} 25% 20%)" stroke-width="12"/></g></svg>`
}

const svgUrl = (content: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(content)}`
export function socialPreviewImage(kind: 'window' | 'coffee' | 'garden'): string {
  const scene = kind === 'window'
    ? '<rect width="600" height="600" fill="#1d304a"/><rect x="85" y="65" width="430" height="460" rx="170" fill="#b9d6e7"/><circle cx="380" cy="210" r="69" fill="#fff0ba"/><path d="M85 355 230 270l190 120 95-60v195H85" fill="#6c889d"/><path d="M300 65v460M85 350h430" stroke="#374963" stroke-width="22"/><path d="M55 525h490v25H55" fill="#e0b191"/><path d="M410 525v-50h55v50M405 475h65" fill="#c98178"/><path d="M437 480c-55-25-45-70-32-74 39 3 41 45 32 74m0-15c38-49 62-32 58-12-5 24-34 33-58 33" fill="#638d6f"/>'
    : kind === 'coffee'
      ? '<rect width="600" height="600" fill="#dfc9aa"/><path d="M0 190h600M200 0v600" stroke="#d1b38e" stroke-width="3"/><ellipse cx="315" cy="360" rx="160" ry="80" fill="#c7a582"/><ellipse cx="300" cy="330" rx="135" ry="92" fill="#f1e9db"/><path d="M190 230v90c0 105 220 105 220 0v-90" fill="#e9e0cf"/><path d="M405 245c98-35 116 92 5 91" fill="none" stroke="#e9e0cf" stroke-width="30"/><ellipse cx="300" cy="230" rx="111" ry="66" fill="#f8f1e5"/><ellipse cx="300" cy="231" rx="94" ry="51" fill="#9a6341"/><path d="M248 227c25-40 80-35 102 0-23 32-65 32-102 0" fill="#f6e0b8"/><path d="M160 435h170l-40 75H130Z" fill="#a77855"/><path d="M105 95h145v90H105" fill="#6b866b"/>'
      : '<rect width="600" height="600" fill="#dce8dc"/><circle cx="470" cy="130" r="80" fill="#f9e7b0"/><path d="M0 410c120-130 230-140 600-50v240H0Z" fill="#93b49a"/><path d="M50 600c40-170 160-200 270-250s100-120 120-180" fill="none" stroke="#d5c7a8" stroke-width="70"/><g fill="#4d7d62"><ellipse cx="140" cy="240" rx="58" ry="110"/><ellipse cx="80" cy="340" rx="50" ry="75"/><ellipse cx="510" cy="440" rx="80" ry="120"/></g><g fill="#c8889c"><circle cx="100" cy="360" r="14"/><circle cx="150" cy="290" r="12"/><circle cx="510" cy="400" r="15"/><circle cx="540" cy="470" r="13"/></g>'
  return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">${scene}</svg>`)
}

export interface SocialPreviewStory { name: string; handle: string; caption: string; image: string }
export const SOCIAL_PREVIEW_STORIES: SocialPreviewStory[] = [
  { name: '펀', handle: 'fern.frames', caption: '하루가 시끄러워지기 전, 조용한 한구석.', image: socialPreviewImage('window') },
  { name: '미카', handle: 'mika.mornings', caption: '작은 의식 하나. 아주 좋은 커피.', image: socialPreviewImage('coffee') },
  { name: '준', handle: 'junebug', caption: '멀리 돌아 집으로 가는 길.', image: socialPreviewImage('garden') },
]

/** Local design examples, deliberately outside domain state, storage and generation context. */
export function socialPreviewPosts(app: SocialApp): SocialPost[] {
  if (app === 'discord') return []
  const rows = app === 'twitter'
    ? [{ name: '미카', handle: 'mika_mornings', text: '창문 열면 외출한 걸로 치기로 했다. 내가 정했음.', tags: [] }, { name: '작은 책방', handle: 'littlebookshop', text: '작은 알림: 표지가 마음에 든다는 이유만으로 책을 사도 괜찮아요.', tags: [] }, { name: '펀', handle: 'fernframes', text: '오늘의 날씨: 햇살은 최고, 계획은 글쎄요.', imageUrl: socialPreviewImage('window'), photo: '아치형 창문, 햇살 드는 언덕, 작은 화분이 있는 그림.', tags: [] }]
    : app === 'instagram'
      ? [{ name: '펀', handle: 'fern.frames', text: '부드러운 빛, 느린 아침. 숨 쉴 작은 틈.', imageUrl: socialPreviewImage('window'), photo: '언덕이 내다보이는 햇살 드는 창문 그림.', tags: ['quietcorners', 'morninglight'] }, { name: '미카', handle: 'mika.mornings', text: '첫 모금은 하나의 성격이다', imageUrl: socialPreviewImage('coffee'), photo: '따뜻한 카페 테이블 위 라테 그림.', tags: ['coffeeandcompany'] }, { name: '준', handle: 'junebug', text: '멀리 돌아 집에 가는 길 어딘가 🌿', imageUrl: socialPreviewImage('garden'), photo: '꽃 사이로 굽이진 정원 길 그림.', tags: ['littlewalks'] }]
      : [{ name: '준', handle: 'junebug', title: '좋은 것들의 작은 모음', text: '열어 둔 창문\n여백에 메모가 적힌 책\n네가 차를 어떻게 마시는지 기억하는 사람\n\n그게 다야. 이게 게시물이야.', tags: ['작은 것들', '아주 짧은 목록'] }, { name: '미카', handle: 'moonlit-mika', text: '어디든 공책을 들고 다니며 엄청나게 극적인 문장을 하나씩 적는 문화를 되살려야 한다', tags: ['글쟁이의 고민', '사실 멈춘 적 없음'] }, { name: '펀', handle: 'fern-and-fiction', text: '창가 자리는 마음의 상태다', imageUrl: socialPreviewImage('window'), photo: '따스한 오후 햇살이 드는 창가 자리 그림.', tags: ['포근한 곳', 'art'] }]
  return rows.map((row, index) => ({ ...row, id: `preview:${app}:${index}`, app, account: { id: `preview:${row.handle}`, name: row.name, handle: row.handle }, text: row.text, createdAt: '', likedBy: [] }))
}
