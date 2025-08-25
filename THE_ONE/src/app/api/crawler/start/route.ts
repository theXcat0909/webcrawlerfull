import { NextRequest, NextResponse } from 'next/server'
import * as cheerio from 'cheerio'
import fetch from 'node-fetch'
import { crawlerSessions, normalizeUrl, isValidUrl, type CrawlerSession } from '@/lib/crawler-sessions'

function detectLanguage(url: string, title?: string): string {
  try {
    const urlObj = new URL(url)
    const pathname = urlObj.pathname.toLowerCase()
    
    // Check URL path for language indicators
    const langPatterns = [
      { lang: 'es', patterns: ['/es/', '/espanol/', '/spanish/'] },
      { lang: 'fr', patterns: ['/fr/', '/francais/', '/french/'] },
      { lang: 'de', patterns: ['/de/', '/deutsch/', '/german/'] },
      { lang: 'it', patterns: ['/it/', '/italiano/', '/italian/'] },
      { lang: 'pt', patterns: ['/pt/', '/portugues/', '/portuguese/'] },
      { lang: 'ru', patterns: ['/ru/', '/russian/'] },
      { lang: 'ja', patterns: ['/ja/', '/japanese/'] },
      { lang: 'ko', patterns: ['/ko/', '/korean/'] },
      { lang: 'zh', patterns: ['/zh/', '/chinese/', '/cn/'] },
      { lang: 'ar', patterns: ['/ar/', '/arabic/'] },
      { lang: 'hi', patterns: ['/hi/', '/hindi/'] },
      { lang: 'en', patterns: ['/en/', '/english/'] }
    ]
    
    for (const { lang, patterns } of langPatterns) {
      if (patterns.some(pattern => pathname.includes(pattern))) {
        return lang
      }
    }
    
    // Check for language subdomains
    const subdomain = urlObj.hostname.split('.')[0]
    const langCodes = ['es', 'fr', 'de', 'it', 'pt', 'ru', 'ja', 'ko', 'zh', 'ar', 'hi', 'en']
    if (langCodes.includes(subdomain)) {
      return subdomain
    }
    
    // Check title for language indicators (basic detection)
    if (title) {
      const titleLower = title.toLowerCase()
      if (titleLower.includes('español') || titleLower.includes('spanish')) return 'es'
      if (titleLower.includes('français') || titleLower.includes('french')) return 'fr'
      if (titleLower.includes('deutsch') || titleLower.includes('german')) return 'de'
      if (titleLower.includes('italiano') || titleLower.includes('italian')) return 'it'
      if (titleLower.includes('português') || titleLower.includes('portuguese')) return 'pt'
      if (titleLower.includes('русский') || titleLower.includes('russian')) return 'ru'
      if (titleLower.includes('日本語') || titleLower.includes('japanese')) return 'ja'
      if (titleLower.includes('한국어') || titleLower.includes('korean')) return 'ko'
      if (titleLower.includes('中文') || titleLower.includes('chinese')) return 'zh'
      if (titleLower.includes('العربية') || titleLower.includes('arabic')) return 'ar'
      if (titleLower.includes('हिंदी') || titleLower.includes('hindi')) return 'hi'
      if (titleLower.includes('english') || titleLower.includes('inglés')) return 'en'
    }
    
    // Default to English if no language detected
    return 'en'
  } catch {
    return 'en'
  }
}

async function fetchPage(url: string): Promise<{ html: string; title?: string }> {
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; WebCrawler/1.0)'
      },
      timeout: 10000
    })
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }
    
    const html = await response.text()
    const $ = cheerio.load(html)
    const title = $('title').text().trim()
    
    return { html, title }
  } catch (error) {
    console.error(`Error fetching ${url}:`, error)
    return { html: '', title: undefined }
  }
}

function extractLinks(html: string, baseUrl: string): string[] {
  const $ = cheerio.load(html)
  const links: string[] = []
  
  $('a[href]').each((_, element) => {
    const href = $(element).attr('href')
    if (href && !href.startsWith('#') && !href.startsWith('javascript:')) {
      links.push(href)
    }
  })
  
  return links
}

async function crawlPage(session: CrawlerSession, url: string, depth: number) {
  if (session.visited.has(url) || depth > 3) return
  
  session.visited.add(url)
  session.totalProcessed++
  
  const { html, title } = await fetchPage(url)
  
  if (html) {
    // Detect language
    const language = detectLanguage(url, title)
    
    // Add to discovered links
    session.links.push({
      url,
      title,
      depth,
      discovered: new Date().toISOString(),
      language
    })
    
    // Extract and process links
    const rawLinks = extractLinks(html, url)
    const normalizedLinks = rawLinks.map(link => normalizeUrl(link, session.domain))
    const validLinks = normalizedLinks.filter(link => 
      isValidUrl(link, session.domain) && !session.visited.has(link)
    )
    
    // Add to queue
    validLinks.forEach(link => {
      if (!session.queue.some(item => item.url === link)) {
        session.queue.push({ url: link, depth: depth + 1 })
      }
    })
  }
}

async function processQueue(session: CrawlerSession) {
  return new Promise<void>(async (resolve) => {
    const processNext = async () => {
      if (!session.isRunning || session.queue.length === 0) {
        session.activeThreads--
        resolve()
        return
      }

      const item = session.queue.shift()
      if (!item) {
        session.activeThreads--
        resolve()
        return
      }

      await crawlPage(session, item.url, item.depth)
      
      // Dynamic thread splitting logic
      if (session.allowSplitting && 
          session.activeThreads < session.maxThreads && 
          session.queue.length > 2) {
        
        // Create new thread if we have enough URLs in queue
        session.activeThreads++
        session.maxThreads = Math.min(session.maxThreads + 1, 50) // Cap at 50 threads
        processQueue(session).catch(console.error)
      }
      
      // Continue processing in current thread
      setTimeout(processNext, 50) // Small delay to prevent overwhelming
    }
    
    processNext()
  })
}

async function startCrawler(session: CrawlerSession) {
  session.isRunning = true
  session.activeThreads = 1
  session.maxThreads = 1
  session.allowSplitting = true
  session.totalProcessed = 0
  
  // Start initial thread
  await processQueue(session)
  
  // Wait for all threads to complete
  while (session.activeThreads > 0) {
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  
  session.isRunning = false
}

export async function POST(request: NextRequest) {
  try {
    const { domain } = await request.json()
    
    if (!domain) {
      return NextResponse.json({ error: 'Domain is required' }, { status: 400 })
    }
    
    // Clean domain
    const cleanDomain = domain.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0]
    
    // Generate session ID
    const sessionId = `crawler_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    
    // Initialize session
    const session: CrawlerSession = {
      id: sessionId,
      domain: cleanDomain,
      links: [],
      visited: new Set(),
      queue: [
        { url: `https://${cleanDomain}`, depth: 0 },
        { url: `https://www.${cleanDomain}`, depth: 0 }
      ],
      isRunning: false,
      startTime: new Date().toISOString(),
      activeThreads: 0,
      maxThreads: 1,
      allowSplitting: true,
      totalProcessed: 0
    }
    
    crawlerSessions.set(sessionId, session)
    
    // Start crawling in background
    startCrawler(session).catch(console.error)
    
    return NextResponse.json({ 
      sessionId, 
      message: 'Crawler started successfully' 
    })
  } catch (error) {
    console.error('Error starting crawler:', error)
    return NextResponse.json({ error: 'Failed to start crawler' }, { status: 500 })
  }
}