import { describe, expect, it } from 'vitest'
import { courseUrl, lessonParts, maestroParts, momentUrl, parseVideoLink, platformOf, skoolParts, sourceUrl, zoomParts } from './sources.js'

const LESSON = 'https://www.linkedin.com/learning/react-essential-training/using-hooks'

describe('telling the platforms apart', () => {
  it('reads a LinkedIn Learning lesson link as the lesson in its course, and a course link as the course', () => {
    expect(parseVideoLink(`${LESSON}?autoSkip=true&resume=false&u=2113185`)).toEqual({
      platform: 'linkedin-learning',
      videoId: 'react-essential-training/using-hooks',
      listId: 'react-essential-training',
    })
    expect(parseVideoLink('linkedin.com/learning/react-essential-training')).toEqual({
      platform: 'linkedin-learning',
      videoId: null,
      listId: 'react-essential-training',
    })
  })

  it("leaves LinkedIn Learning's own pages alone", () => {
    expect(parseVideoLink('https://www.linkedin.com/learning/topics/python')).toBeNull()
    expect(parseVideoLink('https://www.linkedin.com/learning/me?u=1')).toBeNull()
    expect(parseVideoLink('https://www.linkedin.com/in/someone/')).toBeNull()
  })

  it('still reads YouTube links, and refuses the rest', () => {
    expect(parseVideoLink('https://youtu.be/dQw4w9WgXcQ?list=PLZ6keVEpgaQsvR9l8aFJp80LA2MJ9zj8E')).toEqual({
      platform: 'youtube',
      videoId: 'dQw4w9WgXcQ',
      listId: 'PLZ6keVEpgaQsvR9l8aFJp80LA2MJ9zj8E',
    })
    expect(parseVideoLink('https://www.youtube.com/playlist?list=PLZ6keVEpgaQsvR9l8aFJp80LA2MJ9zj8E')).toMatchObject({ videoId: null })
    expect(parseVideoLink('https://vimeo.com/123')).toBeNull()
    expect(parseVideoLink('  ')).toBeNull()
  })

  it('tells the platform of a video that never said, by its address or the shape of its id', () => {
    expect(platformOf({ videoId: 'dQw4w9WgXcQ', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' })).toBe('youtube')
    expect(platformOf({ videoId: 'react-essential-training/using-hooks', url: LESSON })).toBe('linkedin-learning')
    expect(platformOf({ videoId: 'react-essential-training/using-hooks' })).toBe('linkedin-learning')
    expect(platformOf({ videoId: 'x', platform: 'udemy' })).toBe('udemy')
  })

  it('links to a moment the way each platform takes it', () => {
    expect(momentUrl({ videoId: 'dQw4w9WgXcQ' }, 90.7)).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=90s')
    expect(momentUrl({ videoId: 'react-essential-training/using-hooks', url: LESSON }, 90.7)).toBe(`${LESSON}?t=90`)
    expect(momentUrl({ videoId: 'react-essential-training/using-hooks', url: `${LESSON}?u=1` }, 5)).toBe(`${LESSON}?u=1&t=5`)
  })

  it("knows a video's page and its course's page without being told", () => {
    expect(sourceUrl({ videoId: 'react-essential-training/using-hooks' })).toBe(LESSON)
    expect(sourceUrl({ videoId: 'dQw4w9WgXcQ' })).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
    expect(courseUrl('linkedin-learning', 'react-essential-training')).toBe('https://www.linkedin.com/learning/react-essential-training')
    expect(courseUrl('youtube', 'PLabc')).toBe('https://www.youtube.com/playlist?list=PLabc')
    expect(lessonParts('react-essential-training/using-hooks')).toEqual({ course: 'react-essential-training', lesson: 'using-hooks' })
    expect(lessonParts('dQw4w9WgXcQ')).toBeNull()
  })
})

const SKOOL_LESSON = 'https://www.skool.com/muslimfilmmakers/classroom/1e816385?md=ca63f60a0e5c44d7868c0ae0f681942d'
const SKOOL_ID = 'skool:muslimfilmmakers:1e816385:ca63f60a0e5c44d7868c0ae0f681942d'

describe('Skool', () => {
  it('reads a lesson link as the lesson in its course, and a classroom link without one as the course', () => {
    expect(parseVideoLink(SKOOL_LESSON)).toEqual({ platform: 'skool', videoId: SKOOL_ID, listId: 'skool:muslimfilmmakers:1e816385' })
    expect(parseVideoLink('skool.com/muslimfilmmakers/classroom/1e816385')).toEqual({
      platform: 'skool',
      videoId: null,
      listId: 'skool:muslimfilmmakers:1e816385',
    })
  })

  it("leaves Skool's other pages alone", () => {
    expect(parseVideoLink('https://www.skool.com/muslimfilmmakers/classroom')).toBeNull()
    expect(parseVideoLink('https://www.skool.com/muslimfilmmakers/about')).toBeNull()
    expect(parseVideoLink('https://www.skool.com/discovery')).toBeNull()
  })

  it('tells a Skool lesson by its address or its id, never as LinkedIn Learning', () => {
    expect(platformOf({ videoId: SKOOL_ID })).toBe('skool')
    expect(platformOf({ videoId: 'x', url: SKOOL_LESSON })).toBe('skool')
    expect(SKOOL_ID).not.toContain('/')
  })

  it('rebuilds the lesson, course and moment addresses from the id', () => {
    expect(sourceUrl({ videoId: SKOOL_ID })).toBe(SKOOL_LESSON)
    expect(courseUrl('skool', 'skool:muslimfilmmakers:1e816385')).toBe('https://www.skool.com/muslimfilmmakers/classroom/1e816385')
    expect(momentUrl({ videoId: SKOOL_ID }, 90.7)).toBe(`${SKOOL_LESSON}&t=90`)
    expect(skoolParts(SKOOL_ID)).toEqual({ group: 'muslimfilmmakers', course: '1e816385', lesson: 'ca63f60a0e5c44d7868c0ae0f681942d' })
    expect(skoolParts('skool:muslimfilmmakers:1e816385')).toEqual({ group: 'muslimfilmmakers', course: '1e816385' })
    expect(skoolParts('dQw4w9WgXcQ')).toBeNull()
  })
})

const MAESTRO_COURSE = 'https://www.bbcmaestro.com/courses/evy-poumpouras/the-art-of-influence'
const MAESTRO_LESSON = `${MAESTRO_COURSE}/lessons/self-respect`
const MAESTRO_ID = 'bbc-maestro:evy-poumpouras:the-art-of-influence:self-respect'
const MAESTRO_LIST = 'bbc-maestro:evy-poumpouras:the-art-of-influence'

describe('BBC Maestro', () => {
  it('reads a lesson link as the lesson in its course, the trailer as one too, and the course page as the course', () => {
    expect(parseVideoLink(`${MAESTRO_LESSON}?autoplay=true#lesson-player`)).toEqual({ platform: 'bbc-maestro', videoId: MAESTRO_ID, listId: MAESTRO_LIST })
    expect(parseVideoLink(`${MAESTRO_COURSE}/trailer?autoplay=true#lesson-player`)).toEqual({
      platform: 'bbc-maestro',
      videoId: `${MAESTRO_LIST}:trailer`,
      listId: MAESTRO_LIST,
    })
    expect(parseVideoLink('bbcmaestro.com/courses/evy-poumpouras/the-art-of-influence')).toEqual({ platform: 'bbc-maestro', videoId: null, listId: MAESTRO_LIST })
  })

  it("leaves BBC Maestro's other pages alone", () => {
    expect(parseVideoLink('https://www.bbcmaestro.com/courses')).toBeNull()
    expect(parseVideoLink('https://www.bbcmaestro.com/courses/evy-poumpouras')).toBeNull()
    expect(parseVideoLink(`${MAESTRO_COURSE}/reviews`)).toBeNull()
    expect(parseVideoLink('https://www.bbcmaestro.com/explore')).toBeNull()
  })

  it('tells a lesson by its address or its id, never as LinkedIn Learning', () => {
    expect(platformOf({ videoId: MAESTRO_ID })).toBe('bbc-maestro')
    expect(platformOf({ videoId: 'x', url: MAESTRO_LESSON })).toBe('bbc-maestro')
    expect(MAESTRO_ID).not.toContain('/')
  })

  it('rebuilds the lesson, trailer, course and moment addresses from the id', () => {
    expect(sourceUrl({ videoId: MAESTRO_ID })).toBe(MAESTRO_LESSON)
    expect(sourceUrl({ videoId: `${MAESTRO_LIST}:trailer` })).toBe(`${MAESTRO_COURSE}/trailer`)
    expect(courseUrl('bbc-maestro', MAESTRO_LIST)).toBe(MAESTRO_COURSE)
    expect(momentUrl({ videoId: MAESTRO_ID }, 90.7)).toBe(`${MAESTRO_LESSON}?t=90`)
    expect(maestroParts(MAESTRO_ID)).toEqual({ maestro: 'evy-poumpouras', course: 'the-art-of-influence', lesson: 'self-respect' })
    expect(maestroParts(MAESTRO_LIST)).toEqual({ maestro: 'evy-poumpouras', course: 'the-art-of-influence' })
    expect(maestroParts('dQw4w9WgXcQ')).toBeNull()
  })
})

const ZOOM_TOKEN = 'Qx7_bT2mKp-9LwZr4HsVn8Ye.Jd3Fa6Gc1Ub-5Mo'
const ZOOM_RECORDING = `https://zoom.us/rec/share/${ZOOM_TOKEN}`
const ZOOM_ID = `zoom:${ZOOM_TOKEN}`

describe('Zoom', () => {
  it("reads a shared recording's link as the recording, on whichever of Zoom's hosts, and in no course", () => {
    expect(parseVideoLink(`https://us02web.zoom.us/rec/share/${ZOOM_TOKEN}`)).toEqual({ platform: 'zoom', videoId: ZOOM_ID, listId: null })
    expect(parseVideoLink(`zoom.us/rec/share/${ZOOM_TOKEN}?t=90`)).toEqual({ platform: 'zoom', videoId: ZOOM_ID, listId: null })
    expect(parseVideoLink(`https://acme.zoom.us/rec/share/${ZOOM_TOKEN}`)?.videoId).toBe(ZOOM_ID)
  })

  it('tells one recording of several by when it started', () => {
    expect(parseVideoLink(`${ZOOM_RECORDING}?startTime=1797066077000`)?.videoId).toBe(`${ZOOM_ID}:1797066077000`)
    expect(parseVideoLink(`${ZOOM_RECORDING}?pageType=web&startTime=1797066077000&continueMode=true`)?.videoId).toBe(`${ZOOM_ID}:1797066077000`)
    expect(parseVideoLink(`${ZOOM_RECORDING}?startTime=soon`)?.videoId).toBe(ZOOM_ID)
  })

  it("leaves Zoom's other pages alone", () => {
    expect(parseVideoLink('https://us02web.zoom.us/j/81234567890')).toBeNull()
    expect(parseVideoLink('https://zoom.us/rec/share')).toBeNull()
    expect(parseVideoLink('https://zoom.us/recording')).toBeNull()
    expect(parseVideoLink(`https://notzoom.us/rec/share/${ZOOM_TOKEN}`)).toBeNull()
  })

  it('tells a recording by its address or its id, never as LinkedIn Learning', () => {
    expect(platformOf({ videoId: ZOOM_ID })).toBe('zoom')
    expect(platformOf({ videoId: 'x', url: `https://us02web.zoom.us/rec/share/${ZOOM_TOKEN}` })).toBe('zoom')
    expect(ZOOM_ID).not.toContain('/')
  })

  it('rebuilds the recording and moment addresses from the id, and keeps the address a note names', () => {
    expect(sourceUrl({ videoId: ZOOM_ID })).toBe(ZOOM_RECORDING)
    expect(sourceUrl({ videoId: `${ZOOM_ID}:1797066077000` })).toBe(`${ZOOM_RECORDING}?startTime=1797066077000`)
    expect(sourceUrl({ videoId: ZOOM_ID, url: `https://us02web.zoom.us/rec/share/${ZOOM_TOKEN}` })).toBe(`https://us02web.zoom.us/rec/share/${ZOOM_TOKEN}`)
    expect(momentUrl({ videoId: ZOOM_ID }, 90.7)).toBe(`${ZOOM_RECORDING}?t=90`)
    expect(momentUrl({ videoId: `${ZOOM_ID}:1797066077000` }, 90.7)).toBe(`${ZOOM_RECORDING}?startTime=1797066077000&t=90`)
    expect(zoomParts(ZOOM_ID)).toEqual({ token: ZOOM_TOKEN })
    expect(zoomParts(`${ZOOM_ID}:1797066077000`)).toEqual({ token: ZOOM_TOKEN, startTime: '1797066077000' })
    expect(zoomParts('dQw4w9WgXcQ')).toBeNull()
  })
})
