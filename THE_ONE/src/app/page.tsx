'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Loader2, ExternalLink, Play, Square, Globe, Layers, Zap, Pause, Play as PlayIcon } from 'lucide-react'

interface CrawlerLink {
  url: string
  title?: string
  depth: number
  discovered: string
  language?: string
}

export default function Home() {
  const [domain, setDomain] = useState('')
  const [isCrawling, setIsCrawling] = useState(false)
  const [links, setLinks] = useState<CrawlerLink[]>([])
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [threadInfo, setThreadInfo] = useState<{
    activeThreads: number
    maxThreads: number
    allowSplitting: boolean
    totalProcessed: number
  }>({
    activeThreads: 0,
    maxThreads: 1,
    allowSplitting: true,
    totalProcessed: 0
  })

  const startCrawling = async () => {
    if (!domain.trim()) return
    
    setIsCrawling(true)
    setLinks([])
    
    try {
      const response = await fetch('/api/crawler/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: domain.trim() })
      })
      
      const data = await response.json()
      setSessionId(data.sessionId)
    } catch (error) {
      console.error('Error starting crawler:', error)
      setIsCrawling(false)
    }
  }

  const stopCrawling = async () => {
    if (!sessionId) return
    
    try {
      await fetch('/api/crawler/stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId })
      })
      
      setIsCrawling(false)
      setSessionId(null)
      setThreadInfo({
        activeThreads: 0,
        maxThreads: 1,
        allowSplitting: true,
        totalProcessed: 0
      })
    } catch (error) {
      console.error('Error stopping crawler:', error)
    }
  }

  const toggleSplitting = async () => {
    if (!sessionId) return
    
    try {
      const response = await fetch('/api/crawler/splitting', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          sessionId, 
          allowSplitting: !threadInfo.allowSplitting 
        })
      })
      
      const data = await response.json()
      setThreadInfo(prev => ({
        ...prev,
        allowSplitting: data.currentState
      }))
    } catch (error) {
      console.error('Error toggling thread splitting:', error)
    }
  }

  // Poll for updates when crawling
  useEffect(() => {
    if (!isCrawling || !sessionId) return

    const pollInterval = setInterval(async () => {
      try {
        const response = await fetch(`/api/crawler/status?sessionId=${sessionId}`)
        const data = await response.json()
        
        if (data.links) {
          setLinks(data.links)
        }
        
        if (data.activeThreads !== undefined) {
          setThreadInfo({
            activeThreads: data.activeThreads,
            maxThreads: data.maxThreads,
            allowSplitting: data.allowSplitting,
            totalProcessed: data.totalProcessed
          })
        }
        
        if (data.status === 'stopped') {
          setIsCrawling(false)
          setSessionId(null)
          clearInterval(pollInterval)
        }
      } catch (error) {
        console.error('Error polling crawler status:', error)
      }
    }, 1000)

    return () => clearInterval(pollInterval)
  }, [isCrawling, sessionId])

  const formatUrl = (url: string) => {
    try {
      const urlObj = new URL(url)
      return urlObj.pathname + urlObj.search + urlObj.hash
    } catch {
      return url
    }
  }

  const getDomainFromUrl = (url: string) => {
    try {
      const urlObj = new URL(url)
      return urlObj.hostname
    } catch {
      return url
    }
  }

  const detectLanguage = (url: string, title?: string): string => {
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

  const getLanguageName = (lang: string): string => {
    const languageNames: { [key: string]: string } = {
      'en': 'English',
      'es': 'Español',
      'fr': 'Français',
      'de': 'Deutsch',
      'it': 'Italiano',
      'pt': 'Português',
      'ru': 'Русский',
      'ja': '日本語',
      'ko': '한국어',
      'zh': '中文',
      'ar': 'العربية',
      'hi': 'हिंदी'
    }
    return languageNames[lang] || lang.toUpperCase()
  }

  // Group links by language
  const linksByLanguage = links.reduce((acc, link) => {
    const language = link.language || detectLanguage(link.url, link.title)
    if (!acc[language]) {
      acc[language] = []
    }
    acc[language].push({ ...link, language })
    return acc
  }, {} as { [key: string]: CrawlerLink[] })

  // Sort languages: English first, then alphabetically
  const sortedLanguages = Object.keys(linksByLanguage).sort((a, b) => {
    if (a === 'en') return -1
    if (b === 'en') return 1
    return a.localeCompare(b)
  })

  // Group links by depth
  const linksByDepth = links.reduce((acc, link) => {
    if (!acc[link.depth]) {
      acc[link.depth] = []
    }
    acc[link.depth].push(link)
    return acc
  }, {} as { [key: number]: CrawlerLink[] })

  // Get all depth levels and sort them
  const depthLevels = Object.keys(linksByDepth).map(Number).sort((a, b) => a - b)

  const getDepthDescription = (depth: number): string => {
    switch (depth) {
      case 0: return 'Homepage'
      case 1: return 'Direct Links'
      case 2: return 'Second Level'
      case 3: return 'Third Level'
      default: return `Depth ${depth}`
    }
  }

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold tracking-tight">Web Crawler</h1>
          <p className="text-muted-foreground">
            Discover all subpages and links from any domain
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Start Crawling</CardTitle>
            <CardDescription>
              Enter a domain to discover all its subpages and links
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="Enter domain (e.g., google.com)"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                disabled={isCrawling}
                onKeyPress={(e) => e.key === 'Enter' && !isCrawling && startCrawling()}
              />
              <Button
                onClick={isCrawling ? stopCrawling : startCrawling}
                disabled={!domain.trim() || (isCrawling && !sessionId)}
                className="min-w-[100px]"
              >
                {isCrawling ? (
                  <>
                    <Square className="w-4 h-4 mr-2" />
                    Stop
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 mr-2" />
                    Start
                  </>
                )}
              </Button>
            </div>
            
            {isCrawling && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Crawling in progress... Found {links.length} links</span>
                </div>
                
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-muted/50 rounded-lg">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-primary">{threadInfo.activeThreads}</div>
                    <div className="text-xs text-muted-foreground">Active Threads</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-primary">{threadInfo.maxThreads}</div>
                    <div className="text-xs text-muted-foreground">Max Threads</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-primary">{threadInfo.totalProcessed}</div>
                    <div className="text-xs text-muted-foreground">Processed</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-primary">{links.length}</div>
                    <div className="text-xs text-muted-foreground">Discovered</div>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <Button
                    variant={threadInfo.allowSplitting ? "default" : "outline"}
                    size="sm"
                    onClick={toggleSplitting}
                    disabled={!isCrawling}
                    className="flex items-center gap-2"
                  >
                    {threadInfo.allowSplitting ? (
                      <>
                        <Pause className="w-4 h-4" />
                        Pause Splitting
                      </>
                    ) : (
                      <>
                        <PlayIcon className="w-4 h-4" />
                        Resume Splitting
                      </>
                    )}
                  </Button>
                  <Badge variant={threadInfo.allowSplitting ? "default" : "secondary"} className="flex items-center gap-1">
                    <Zap className="w-3 h-3" />
                    {threadInfo.allowSplitting ? "Auto-splitting ON" : "Auto-splitting OFF"}
                  </Badge>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Discovered Links ({links.length})</CardTitle>
            <CardDescription>
              Organize links by language or by crawl depth. Click any link to open in a new tab.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {links.length === 0 ? (
              <div className="text-center text-muted-foreground py-8">
                No links discovered yet. Start crawling to see results.
              </div>
            ) : (
              <Tabs defaultValue="language" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="language" className="flex items-center gap-2">
                    <Globe className="w-4 h-4" />
                    By Language
                  </TabsTrigger>
                  <TabsTrigger value="depth" className="flex items-center gap-2">
                    <Layers className="w-4 h-4" />
                    By Depth
                  </TabsTrigger>
                </TabsList>
                
                {/* Language View */}
                <TabsContent value="language" className="mt-4">
                  <Tabs defaultValue={sortedLanguages[0] || 'en'} className="w-full">
                    <TabsList className="grid w-full grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2">
                      {sortedLanguages.map((lang) => (
                        <TabsTrigger key={lang} value={lang} className="text-xs">
                          <Globe className="w-3 h-3 mr-1" />
                          {getLanguageName(lang)} ({linksByLanguage[lang].length})
                        </TabsTrigger>
                      ))}
                    </TabsList>
                    
                    {sortedLanguages.map((lang) => (
                      <TabsContent key={lang} value={lang} className="mt-4">
                        <ScrollArea className="h-[500px] w-full border rounded-md p-4">
                          <div className="space-y-2">
                            {linksByLanguage[lang].map((link, index) => (
                              <div
                                key={index}
                                className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                              >
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-1">
                                    <Badge variant="secondary" className="text-xs">
                                      Depth {link.depth}
                                    </Badge>
                                    <Badge variant="outline" className="text-xs">
                                      {getLanguageName(lang)}
                                    </Badge>
                                    <span className="text-xs text-muted-foreground">
                                      {getDomainFromUrl(link.url)}
                                    </span>
                                  </div>
                                  <a
                                    href={link.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-sm font-medium text-primary hover:underline block truncate"
                                  >
                                    {formatUrl(link.url)}
                                  </a>
                                  {link.title && (
                                    <p className="text-xs text-muted-foreground mt-1 truncate">
                                      {link.title}
                                    </p>
                                  )}
                                </div>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  asChild
                                  className="ml-2 flex-shrink-0"
                                >
                                  <a
                                    href={link.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Open in new tab"
                                  >
                                    <ExternalLink className="w-4 h-4" />
                                  </a>
                                </Button>
                              </div>
                            ))}
                          </div>
                        </ScrollArea>
                      </TabsContent>
                    ))}
                  </Tabs>
                </TabsContent>
                
                {/* Depth View */}
                <TabsContent value="depth" className="mt-4">
                  <Tabs defaultValue={depthLevels[0]?.toString() || '0'} className="w-full">
                    <TabsList className="grid w-full grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2">
                      {depthLevels.map((depth) => (
                        <TabsTrigger key={depth} value={depth.toString()} className="text-xs">
                          <Layers className="w-3 h-3 mr-1" />
                          {getDepthDescription(depth)} ({linksByDepth[depth].length})
                        </TabsTrigger>
                      ))}
                    </TabsList>
                    
                    {depthLevels.map((depth) => (
                      <TabsContent key={depth} value={depth.toString()} className="mt-4">
                        <ScrollArea className="h-[500px] w-full border rounded-md p-4">
                          <div className="space-y-2">
                            {linksByDepth[depth].map((link, index) => (
                              <div
                                key={index}
                                className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                              >
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-1">
                                    <Badge variant="secondary" className="text-xs">
                                      Depth {link.depth}
                                    </Badge>
                                    {link.language && (
                                      <Badge variant="outline" className="text-xs">
                                        {getLanguageName(link.language)}
                                      </Badge>
                                    )}
                                    <span className="text-xs text-muted-foreground">
                                      {getDomainFromUrl(link.url)}
                                    </span>
                                  </div>
                                  <a
                                    href={link.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-sm font-medium text-primary hover:underline block truncate"
                                  >
                                    {formatUrl(link.url)}
                                  </a>
                                  {link.title && (
                                    <p className="text-xs text-muted-foreground mt-1 truncate">
                                      {link.title}
                                    </p>
                                  )}
                                </div>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  asChild
                                  className="ml-2 flex-shrink-0"
                                >
                                  <a
                                    href={link.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Open in new tab"
                                  >
                                    <ExternalLink className="w-4 h-4" />
                                  </a>
                                </Button>
                              </div>
                            ))}
                          </div>
                        </ScrollArea>
                      </TabsContent>
                    ))}
                  </Tabs>
                </TabsContent>
              </Tabs>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}