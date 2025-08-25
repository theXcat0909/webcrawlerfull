import { NextRequest, NextResponse } from 'next/server'
import { crawlerSessions } from '@/lib/crawler-sessions'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const sessionId = searchParams.get('sessionId')
    
    if (!sessionId) {
      return NextResponse.json({ error: 'Session ID is required' }, { status: 400 })
    }
    
    const session = crawlerSessions.get(sessionId)
    
    if (!session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }
    
    return NextResponse.json({
      sessionId: session.id,
      domain: session.domain,
      status: session.isRunning ? 'running' : 'stopped',
      links: session.links,
      linksCount: session.links.length,
      queueSize: session.queue.length,
      visitedCount: session.visited.size,
      activeThreads: session.activeThreads,
      maxThreads: session.maxThreads,
      allowSplitting: session.allowSplitting,
      totalProcessed: session.totalProcessed,
      startTime: session.startTime,
      elapsedTime: session.isRunning ? Date.now() - new Date(session.startTime).getTime() : null
    })
  } catch (error) {
    console.error('Error getting crawler status:', error)
    return NextResponse.json({ error: 'Failed to get crawler status' }, { status: 500 })
  }
}