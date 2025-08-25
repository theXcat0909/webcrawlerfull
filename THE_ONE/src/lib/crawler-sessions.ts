export interface CrawlerLink {
  url: string
  title?: string
  depth: number
  discovered: string
  language?: string
}

export interface CrawlerSession {
  id: string
  domain: string
  links: CrawlerLink[]
  visited: Set<string>
  queue: Array<{ url: string; depth: number }>
  isRunning: boolean
  startTime: string
  activeThreads: number
  maxThreads: number
  allowSplitting: boolean
  totalProcessed: number
}

// Global crawler sessions storage
declare global {
  var crawlerSessions: Map<string, CrawlerSession> | undefined
}

export const crawlerSessions = global.crawlerSessions || new Map<string, CrawlerSession>()

if (!global.crawlerSessions) {
  global.crawlerSessions = crawlerSessions
}

export function normalizeUrl(url: string, baseDomain: string): string {
  try {
    // If URL is relative, make it absolute
    if (url.startsWith('/')) {
      return `https://${baseDomain}${url}`
    }
    
    // If URL doesn't have protocol, add https://
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      return `https://${url}`
    }
    
    return url
  } catch {
    return url
  }
}

export function isValidUrl(url: string, baseDomain: string): boolean {
  try {
    const urlObj = new URL(url)
    return urlObj.hostname === baseDomain || urlObj.hostname === `www.${baseDomain}`
  } catch {
    return false
  }
}