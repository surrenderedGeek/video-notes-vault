import { parsePlaylistId, parseVideoId, playlistUrl, timestampUrl, watchUrl } from './youtube.js'
import type { Platform, VideoMeta } from './types.js'

/**
 * Where a video comes from, and the addresses that follow from it. YouTube's own helpers stay in
 * youtube.ts; this is the one place that tells the platforms apart, so nothing else has to.
 */

const LINKEDIN_LEARNING = 'https://www.linkedin.com/learning/'
const SKOOL = 'https://www.skool.com/'

/**
 * A Skool lesson's id is `skool:<group>:<course>:<lesson>`, and its course's `skool:<group>:<course>`.
 * The lesson is in the address's query (`?md=`), so the id carries all three to rebuild it. No
 * slash, on purpose: an app that doesn't know Skool reads an id with one as LinkedIn Learning's.
 */
const SKOOL_ID = /^skool:([\w-]+):([\w-]+)(?::([\w-]+))?$/

const BBC_MAESTRO = 'https://www.bbcmaestro.com/courses/'

/**
 * A BBC Maestro lesson's id is `bbc-maestro:<maestro>:<course>:<lesson>`, and its course's
 * `bbc-maestro:<maestro>:<course>`, the slugs in its address. A course's trailer is its lesson
 * `trailer`, which lives at the course's /trailer rather than under /lessons/.
 */
const BBC_MAESTRO_ID = /^bbc-maestro:([\w-]+):([\w-]+)(?::([\w-]+))?$/
const TRAILER = 'trailer'

const ZOOM = 'https://zoom.us/rec/share/'

/** A recording's page, on whichever of Zoom's hosts: zoom.us, us02web.zoom.us, a company's own. */
const ZOOM_PAGE = /^https:\/\/(?:[\w-]+\.)?zoom\.us\/rec\//

/**
 * A Zoom recording's id is `zoom:<token>`, the token in the link it was shared by. A link that
 * names one recording of several, by when it started (`?startTime=`), adds that:
 * `zoom:<token>:<startTime>`. The host isn't kept: zoom.us plays every recording.
 */
const ZOOM_ID = /^zoom:([\w.-]+)(?::(\d+))?$/

/** Pages under /learning/ that are the site's own, not a course. */
const NOT_A_COURSE = new Set([
  'topics',
  'paths',
  'collections',
  'instructors',
  'search',
  'me',
  'browse',
  'subscription',
  'settings',
  'certificates',
  'content',
  'login',
  'signup',
])

type Source = Pick<VideoMeta, 'videoId'> & Partial<Pick<VideoMeta, 'platform' | 'url'>>

/**
 * The platform a video is from. Notes written before this was kept say nothing, so it's told
 * from the address, or failing that the id: a LinkedIn Learning lesson's is course/lesson, and
 * YouTube's never has a slash.
 */
export function platformOf(video: Source): Platform {
  if (video.platform) return video.platform
  if (video.url?.startsWith(SKOOL) || video.videoId.startsWith('skool:')) return 'skool'
  if (video.url?.startsWith(BBC_MAESTRO) || video.videoId.startsWith('bbc-maestro:')) return 'bbc-maestro'
  if ((video.url && ZOOM_PAGE.test(video.url)) || video.videoId.startsWith('zoom:')) return 'zoom'
  return video.url?.startsWith(LINKEDIN_LEARNING) || video.videoId.includes('/') ? 'linkedin-learning' : 'youtube'
}

/** What a pasted or visited address names: a video, the list it's in, or both. */
export interface VideoLink {
  platform: Platform
  videoId: string | null
  listId: string | null
}

export function parseVideoLink(input: string): VideoLink | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  return skoolLink(trimmed) ?? maestroLink(trimmed) ?? zoomLink(trimmed) ?? linkedInLink(trimmed) ?? youTubeLink(trimmed)
}

function youTubeLink(input: string): VideoLink | null {
  const videoId = parseVideoId(input)
  const listId = parsePlaylistId(input)
  return videoId || listId ? { platform: 'youtube', videoId, listId } : null
}

function asUrl(input: string): URL | null {
  try {
    return new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`)
  } catch {
    return null
  }
}

/** skool.com/<group>/classroom/<course>?md=<lesson>: the lesson in its course; without `md`, the course alone. */
function skoolLink(input: string): VideoLink | null {
  const url = asUrl(input)
  if (!url || url.hostname.replace(/^www\./, '') !== 'skool.com') return null
  const [group, classroom, course] = url.pathname.split('/').filter(Boolean)
  const word = /^[\w-]+$/
  if (classroom !== 'classroom' || !group || !course || !word.test(group) || !word.test(course)) return null
  const lesson = url.searchParams.get('md')
  const listId = `skool:${group}:${course}`
  return { platform: 'skool', videoId: lesson && word.test(lesson) ? `${listId}:${lesson}` : null, listId }
}

/** The group, course and lesson in a Skool id; a course's has no lesson. */
export function skoolParts(id: string): { group: string; course: string; lesson?: string } | null {
  const match = id.match(SKOOL_ID)
  if (!match) return null
  return { group: match[1], course: match[2], ...(match[3] ? { lesson: match[3] } : {}) }
}

/**
 * bbcmaestro.com/courses/<maestro>/<course>/lessons/<lesson>, or its /trailer: the lesson in its
 * course; the course's own page, the course alone.
 */
function maestroLink(input: string): VideoLink | null {
  const url = asUrl(input)
  if (!url || url.hostname.replace(/^www\./, '') !== 'bbcmaestro.com') return null
  const [courses, maestro, course, kind, lesson] = url.pathname.split('/').filter(Boolean)
  const word = /^[\w-]+$/
  if (courses !== 'courses' || !maestro || !course || !word.test(maestro) || !word.test(course)) return null
  const listId = `bbc-maestro:${maestro}:${course}`
  if (kind === TRAILER) return { platform: 'bbc-maestro', videoId: `${listId}:${TRAILER}`, listId }
  if (kind === 'lessons' && lesson && word.test(lesson)) return { platform: 'bbc-maestro', videoId: `${listId}:${lesson}`, listId }
  return kind ? null : { platform: 'bbc-maestro', videoId: null, listId }
}

/** The maestro, course and lesson in a BBC Maestro id; a course's has no lesson. */
export function maestroParts(id: string): { maestro: string; course: string; lesson?: string } | null {
  const match = id.match(BBC_MAESTRO_ID)
  if (!match) return null
  return { maestro: match[1], course: match[2], ...(match[3] ? { lesson: match[3] } : {}) }
}

/** zoom.us/rec/share/<token>, on any of Zoom's hosts: the recording, which is in no course. */
function zoomLink(input: string): VideoLink | null {
  const url = asUrl(input)
  if (!url || (url.hostname !== 'zoom.us' && !url.hostname.endsWith('.zoom.us'))) return null
  const [rec, share, token, more] = url.pathname.split('/').filter(Boolean)
  if (rec !== 'rec' || share !== 'share' || !token || more || !/^[\w.-]+$/.test(token)) return null
  const start = url.searchParams.get('startTime') ?? ''
  return { platform: 'zoom', videoId: `zoom:${token}${/^\d+$/.test(start) ? `:${start}` : ''}`, listId: null }
}

/** The link's token in a Zoom recording's id, and when the recording started, if the id says. */
export function zoomParts(id: string): { token: string; startTime?: string } | null {
  const match = id.match(ZOOM_ID)
  if (!match) return null
  return { token: match[1], ...(match[2] ? { startTime: match[2] } : {}) }
}

/** linkedin.com/learning/<course>/<lesson>: the lesson in its course; without a lesson, the course alone. */
function linkedInLink(input: string): VideoLink | null {
  const url = asUrl(input)
  if (!url) return null
  const host = url.hostname.replace(/^www\./, '')
  if (host !== 'linkedin.com' && !host.endsWith('.linkedin.com')) return null
  const [learning, course, lesson] = url.pathname.split('/').filter(Boolean)
  if (learning !== 'learning' || !course || NOT_A_COURSE.has(course)) return null
  return { platform: 'linkedin-learning', videoId: lesson ? `${course}/${lesson}` : null, listId: course }
}

/** The course and lesson in a LinkedIn Learning id, which is course/lesson. */
export function lessonParts(videoId: string): { course: string; lesson: string } | null {
  const slash = videoId.indexOf('/')
  return slash > 0 && slash < videoId.length - 1 ? { course: videoId.slice(0, slash), lesson: videoId.slice(slash + 1) } : null
}

/** The video's own page. */
export function sourceUrl(video: Source): string {
  if (video.url) return video.url
  const platform = platformOf(video)
  if (platform === 'skool') {
    const parts = skoolParts(video.videoId)
    if (parts) return `${SKOOL}${parts.group}/classroom/${parts.course}${parts.lesson ? `?md=${parts.lesson}` : ''}`
  }
  if (platform === 'bbc-maestro') {
    const parts = maestroParts(video.videoId)
    if (parts) {
      const lesson = !parts.lesson ? '' : parts.lesson === TRAILER ? `/${TRAILER}` : `/lessons/${parts.lesson}`
      return `${BBC_MAESTRO}${parts.maestro}/${parts.course}${lesson}`
    }
  }
  if (platform === 'zoom') {
    const parts = zoomParts(video.videoId)
    if (parts) return `${ZOOM}${parts.token}${parts.startTime ? `?startTime=${parts.startTime}` : ''}`
  }
  return platform === 'linkedin-learning' ? `${LINKEDIN_LEARNING}${video.videoId}` : watchUrl(video.videoId)
}

/**
 * The video at a moment. YouTube's own form for YouTube, and Zoom's player takes `t=` itself.
 * Elsewhere `t=` is the Video Notes extension's convention: its script on the lesson's page
 * moves the video there.
 */
export function momentUrl(video: Source, seconds: number): string {
  const at = Math.floor(seconds)
  if (platformOf(video) === 'youtube') return timestampUrl(video.videoId, at)
  const url = sourceUrl(video)
  return `${url}${url.includes('?') ? '&' : '?'}t=${at}`
}

/** A course's own page: a playlist's on YouTube, a course's on LinkedIn Learning, Skool or BBC Maestro. */
export function courseUrl(platform: Platform, listId: string): string {
  if (platform === 'skool' || platform === 'bbc-maestro') return sourceUrl({ videoId: listId, platform })
  return platform === 'linkedin-learning' ? `${LINKEDIN_LEARNING}${listId}` : playlistUrl(listId)
}
